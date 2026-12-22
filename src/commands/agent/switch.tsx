import React, {useEffect, useState} from 'react';
import {Box, Text} from 'ink';
import {ConfirmInput, Select, Spinner} from '@inkjs/ui';
import zod from 'zod';
import {argument} from 'pastel';
import fs from 'node:fs';
import path from 'node:path';
import {type Gf2Config, requireConfig, saveConfig} from '../../lib/config.js';
import {repoRoot} from '../../lib/git.js';
import {type AgentName, agentFiles, removeAgentFiles, writeAgentFiles} from '../../lib/agentFiles.js';
import {writeSpeckitConfig} from '../../lib/speckit.js';
import {Failure, Hint, Success, TaskRunner, type Step} from '../../lib/ui.js';
import {EscCancel} from '../../lib/tui/cancel.js';
import {Interactive} from '../../lib/tui/interactive.js';

const agentEnum = zod.enum(['claude', 'devin']);

export const args = zod.tuple([
	agentEnum
		.optional()
		.describe(
			argument({
				name: 'agent',
				description: 'Agent to switch to: claude or devin (omit to pick interactively)',
			}),
		),
]);

type Props = {
	args: zod.infer<typeof args>;
};

type Phase =
	| {name: 'load'}
	| {name: 'pick'; config: Gf2Config}
	| {name: 'confirm'; config: Gf2Config; target: AgentName; others: AgentName[]; removable: string[]; speckit: boolean}
	| {name: 'run'; config: Gf2Config; target: AgentName; others: AgentName[]; speckit: boolean}
	| {name: 'done'; target: AgentName}
	| {name: 'skip'}
	| {name: 'error'; message: string};

function removablePaths(root: string, config: Gf2Config, others: AgentName[]): string[] {
	const paths: string[] = [];
	for (const agent of others) {
		for (const file of agentFiles(config, agent)) {
			if (fs.existsSync(path.join(root, file.path))) {
				paths.push(file.path);
			}
		}
	}

	return paths;
}

export default function AgentSwitch({args: [agentArg]}: Props) {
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

			if (agentArg) {
				const root = await repoRoot();
				const others = config.agents.filter(a => a !== agentArg) as AgentName[];
				setPhase({
					name: 'confirm',
					config,
					target: agentArg,
					others,
					removable: removablePaths(root, config, others),
					speckit: fs.existsSync(path.join(root, '.specify')),
				});
			} else {
				setPhase({name: 'pick', config});
			}
		})();
	}, [agentArg]);

	if (phase.name === 'load') {
		return <Spinner label="Loading gfn config…" />;
	}

	if (phase.name === 'error') {
		return <Failure>{phase.message}</Failure>;
	}

	if (phase.name === 'skip') {
		return <Text dimColor>Skipped — nothing changed.</Text>;
	}

	if (phase.name === 'pick') {
		return (
			<Interactive hint="Run it in a terminal.">
				<Box flexDirection="column">
					<Text bold>Switch to which agent?</Text>
					<EscCancel onCancel={() => setPhase({name: 'skip'})} />
					<Select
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
						onChange={async selected => {
							const target = selected as AgentName;
							const root = await repoRoot();
							const others = phase.config.agents.filter(a => a !== target) as AgentName[];
							setPhase({
								name: 'confirm',
								config: phase.config,
								target,
								others,
								removable: removablePaths(root, phase.config, others),
								speckit: fs.existsSync(path.join(root, '.specify')),
							});
						}}
					/>
				</Box>
			</Interactive>
		);
	}

	if (phase.name === 'confirm') {
		const alreadyOnly = phase.others.length === 0 && phase.config.agents.includes(phase.target);
		return (
			<Interactive hint="Run it in a terminal.">
				<Box flexDirection="column">
					<Text bold>Switch agent integration to {phase.target}:</Text>
					<Text>  · write/update {phase.target} files (managed docs merged, user content preserved)</Text>
					{phase.removable.length > 0 ? (
						<>
							<Text color="yellow">  · remove {phase.others.join(', ')} integration files:</Text>
							{phase.removable.map(p => (
								<Text key={p} color="yellow">    - {p}</Text>
							))}
						</>
					) : undefined}
					{phase.speckit ? <Text>  · update spec-kit interop (.specify present)</Text> : undefined}
					{alreadyOnly ? <Text dimColor>  note: {phase.target} is already the only enabled agent — setup will be refreshed</Text> : undefined}
					<Box marginTop={1}>
						<EscCancel onCancel={() => setPhase({name: 'skip'})} />
						<ConfirmInput
							defaultChoice="confirm"
							onConfirm={() =>
								setPhase({name: 'run', config: phase.config, target: phase.target, others: phase.others, speckit: phase.speckit})
							}
							onCancel={() => setPhase({name: 'skip'})}
						/>
					</Box>
				</Box>
			</Interactive>
		);
	}

	if (phase.name === 'run') {
		const {config, target, others, speckit} = phase;
		const steps: Step[] = others.map(agent => ({
			title: `Remove ${agent} integration`,
			run: async () => {
				const root = await repoRoot();
				const removed = await removeAgentFiles(root, config, agent);
				return removed.length > 0 ? removed.join(', ') : 'nothing present';
			},
		}));

		steps.push({
			title: `Write/update ${target} integration`,
			run: async () => {
				const root = await repoRoot();
				const written = await writeAgentFiles(root, agentFiles(config, target, {speckit}));
				return written.join(', ');
			},
		});

		if (speckit) {
			steps.push({
				title: 'Update spec-kit interop config',
				run: async () => writeSpeckitConfig(await repoRoot()),
			});
		}

		steps.push({
			title: 'Update .gfnrc.json',
			run: async () => {
				await saveConfig({...config, agents: [target]});
			},
		});

		return (
			<TaskRunner
				steps={steps}
				onFinish={error => setPhase(error ? {name: 'error', message: error.message} : {name: 'done', target})}
			/>
		);
	}

	return (
		<Box flexDirection="column">
			<Success>Agent integration switched to {phase.target}.</Success>
			<Hint>Commit the changes so every agent session picks them up.</Hint>
		</Box>
	);
}
