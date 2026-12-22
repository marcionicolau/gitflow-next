import React, {useEffect, useState} from 'react';
import {Box, Text} from 'ink';
import {MultiSelect, Spinner} from '@inkjs/ui';
import zod from 'zod';
import {argument} from 'pastel';
import fs from 'node:fs';
import path from 'node:path';
import {type Gf2Config, requireConfig, saveConfig} from '../../lib/config.js';
import {repoRoot} from '../../lib/git.js';
import {
	type AgentFile,
	claudeFiles,
	devinFiles,
	gfnSectionEnd,
	gfnSectionStart,
} from '../../lib/templates/agents.js';
import {Failure, Hint, Success, TaskRunner, type Step} from '../../lib/ui.js';

const agentEnum = zod.enum(['claude', 'devin']);
type Agent = zod.infer<typeof agentEnum>;

export const args = zod.tuple([
	agentEnum
		.optional()
		.describe(
			argument({
				name: 'agent',
				description: 'Agent to enable: claude or devin (omit to pick interactively)',
			}),
		),
]);

export const options = zod.object({
	all: zod.boolean().default(false).describe('Install all agent integrations'),
});

type Props = {
	args: zod.infer<typeof args>;
	options: zod.infer<typeof options>;
};

type Phase =
	| {name: 'load'}
	| {name: 'pick'; config: Gf2Config}
	| {name: 'run'; config: Gf2Config; agents: Agent[]}
	| {name: 'done'; agents: Agent[]}
	| {name: 'error'; message: string};

function mergeManagedFile(existing: string | undefined, section: string, header: string): string {
	const managed = `${gfnSectionStart}\n${section.trim()}\n${gfnSectionEnd}`;
	if (!existing) {
		return `${header}\n\n${managed}\n`;
	}

	const pattern = new RegExp(`${escapeRegex(gfnSectionStart)}[\\s\\S]*?${escapeRegex(gfnSectionEnd)}`);
	if (pattern.test(existing)) {
		return existing.replace(pattern, managed);
	}

	return `${existing.trimEnd()}\n\n${managed}\n`;
}

function escapeRegex(input: string): string {
	return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function writeAgentFiles(root: string, files: AgentFile[]): Promise<string[]> {
	const written: string[] = [];

	for (const file of files) {
		const fullPath = path.join(root, file.path);
		const isManagedDoc = file.path === 'CLAUDE.md' || file.path === 'AGENTS.md';
		const exists = fs.existsSync(fullPath);
		let content: string;

		if (isManagedDoc) {
			const existing = exists ? fs.readFileSync(fullPath, 'utf8') : undefined;
			content = mergeManagedFile(existing, file.content, `# ${file.path === 'CLAUDE.md' ? 'CLAUDE.md' : 'AGENTS.md'}`);
		} else {
			content = file.content;
		}

		fs.mkdirSync(path.dirname(fullPath), {recursive: true});
		fs.writeFileSync(fullPath, content);
		written.push(file.path);
	}

	return written;
}

export default function InstallAgent({args: [agentArg], options: opts}: Props) {
	const [phase, setPhase] = useState<Phase>({name: 'load'});

	useEffect(() => {
		(async () => {
			let config: Gf2Config;
			try {
				config = await requireConfig();
			} catch (error) {
				setPhase({name: 'error', message: error instanceof Error ? error.message : String(error)});
				return;
			}

			if (opts.all) {
				setPhase({name: 'run', config, agents: ['claude', 'devin']});
			} else if (agentArg) {
				setPhase({name: 'run', config, agents: [agentArg]});
			} else {
				setPhase({name: 'pick', config});
			}
		})();
	}, [agentArg, opts.all]);

	if (phase.name === 'load') {
		return <Spinner label="Loading gfn config…" />;
	}

	if (phase.name === 'error') {
		return <Failure>{phase.message}</Failure>;
	}

	if (phase.name === 'pick') {
		return (
			<Box flexDirection="column">
				<Text bold>Which AI agents do you want to enable for this workflow?</Text>
				<MultiSelect
					options={[
						{
							label: 'claude — CLAUDE.md workflow rules + /gfn-feature, /gfn-release, /gfn-spec slash commands',
							value: 'claude' as const,
						},
						{
							label: 'devin — AGENTS.md workflow rules + .devin/skills/gfn-workflow skill',
							value: 'devin' as const,
						},
					]}
					onSubmit={agents => {
						if (agents.length === 0) {
							setPhase({name: 'error', message: 'No agents selected.'});
							return;
						}

						setPhase({name: 'run', config: phase.config, agents: agents as Agent[]});
					}}
				/>
			</Box>
		);
	}

	if (phase.name === 'run') {
		const {config, agents} = phase;
		const steps: Step[] = agents.map(agent => ({
			title: `Install ${agent} integration`,
			run: async () => {
				const root = await repoRoot();
				const speckit = fs.existsSync(path.join(root, '.specify'));
				const files = agent === 'claude' ? claudeFiles(config, {speckit}) : devinFiles(config, {speckit});
				const written = await writeAgentFiles(root, files);
				return written.join(', ');
			},
		}));

		steps.push({
			title: 'Update .gfnrc.json',
			run: async () => {
				const merged = [...new Set([...config.agents, ...agents])] as Gf2Config['agents'];
				await saveConfig({...config, agents: merged});
			},
		});

		return (
			<TaskRunner
				steps={steps}
				onFinish={error => setPhase(error ? {name: 'error', message: error.message} : {name: 'done', agents})}
			/>
		);
	}

	return (
		<Box flexDirection="column">
			<Success>Installed integration for: {phase.agents.join(', ')}</Success>
			<Hint>
				{phase.agents.includes('claude')
					? 'Claude Code: try /gfn-feature or /gfn-spec. '
					: ''}
				{phase.agents.includes('devin') ? 'Devin: the gfn-workflow skill is active via AGENTS.md.' : ''}
			</Hint>
			<Hint>Commit the generated files so every agent session picks them up.</Hint>
		</Box>
	);
}
