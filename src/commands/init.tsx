import React, {useEffect, useState} from 'react';
import {Box, Text} from 'ink';
import {ConfirmInput, Select, Spinner} from '@inkjs/ui';
import zod from 'zod';
import {type Gf2Config, loadConfig, saveConfig} from '../lib/config.js';
import {branchExists, currentBranch, defaultBranch, git, hasCommits, isInsideRepo, repoRoot} from '../lib/git.js';
import {specsReadme} from '../lib/templates/spec.js';
import {Failure, Hint, Success, TaskRunner, type Step} from '../lib/ui.js';
import fs from 'node:fs';
import path from 'node:path';
import {EscCancel} from '../lib/tui/cancel.js';
import {EditorInput} from '../lib/tui/editorInput.js';
import {Interactive} from '../lib/tui/interactive.js';

export const options = zod.object({
	mode: zod.enum(['git-flow', 'main']).optional().describe('Workflow mode'),
	yes: zod.boolean().default(false).describe('Accept all defaults, no prompts'),
});

type Props = {
	options: zod.infer<typeof options>;
};

type Phase =
	| {name: 'check'}
	| {name: 'mode'}
	| {name: 'main'; mode: Gf2Config['mode']}
	| {name: 'dev'; mode: Gf2Config['mode']; main: string}
	| {name: 'version'; mode: Gf2Config['mode']; main: string; dev: string}
	| {name: 'confirm'; config: Gf2Config}
	| {name: 'run'; config: Gf2Config}
	| {name: 'done'}
	| {name: 'error'; message: string};

async function packageVersion(): Promise<string | undefined> {
	try {
		const root = await repoRoot();
		const file = path.join(root, 'package.json');
		if (fs.existsSync(file)) {
			const json = JSON.parse(fs.readFileSync(file, 'utf8')) as {version?: string};
			return json.version;
		}
	} catch {
		// Fall through to default.
	}

	return undefined;
}

export default function Init({options: opts}: Props) {
	const [phase, setPhase] = useState<Phase>({name: 'check'});
	const [defaults, setDefaults] = useState({main: 'main', version: '0.1.0'});

	useEffect(() => {
		(async () => {
			if (!(await isInsideRepo())) {
				setPhase({name: 'error', message: 'Not inside a git repository. Run git init first.'});
				return;
			}

			if (await loadConfig()) {
				setPhase({name: 'error', message: 'gfn is already initialized here (.gfnrc.json exists).'});
				return;
			}

			const detected = await defaultBranch();
			const pkg = await packageVersion();
			const mainDefault = detected ?? 'main';
			const versionDefault = pkg ?? '0.1.0';
			setDefaults({main: mainDefault, version: versionDefault});

			const build = (mode: Gf2Config['mode'], main: string, dev: string, version: string): Gf2Config => ({
				version,
				mode,
				branches: {main, dev},
				prefixes: {feature: 'feature/', release: 'release/', hotfix: 'hotfix/'},
				versionFiles: fs.existsSync(path.join(process.cwd(), 'package.json')) ? ['package.json'] : [],
				agents: [],
			});

			if (opts.yes) {
				setPhase({name: 'run', config: build(opts.mode ?? 'git-flow', mainDefault, 'develop', versionDefault)});
				return;
			}

			if (opts.mode) {
				setPhase({name: 'main', mode: opts.mode});
				return;
			}

			setPhase({name: 'mode'});
		})();
	}, [opts.mode, opts.yes]);

	if (phase.name === 'check') {
		return <Spinner label="Inspecting repository…" />;
	}

	if (phase.name === 'error') {
		return <Failure>{phase.message}</Failure>;
	}

	if (phase.name === 'mode') {
		return (
			<Interactive hint="Use gfn init --yes.">
				<Box flexDirection="column">
					<Text bold>Choose a workflow mode</Text>
					<EscCancel onCancel={() => setPhase({name: 'error', message: 'Cancelled — nothing changed.'})} />
					<Select
						options={[
							{label: 'git-flow — main + dev integration branch, release branches (classic, structured)', value: 'git-flow' as const},
							{label: 'main — single-branch workflow: short-lived features merge straight to main (modern, lean)', value: 'main' as const},
						]}
						onChange={mode => setPhase({name: 'main', mode: mode as Gf2Config['mode']})}
					/>
				</Box>
			</Interactive>
		);
	}

	if (phase.name === 'main') {
		return (
			<Interactive hint="Use gfn init --yes.">
				<Box flexDirection="column">
					<Text>Main branch name (default: {defaults.main})</Text>
					<EditorInput
						key="main"
						onCancel={() => setPhase({name: 'error', message: 'Cancelled — nothing changed.'})}
						placeholder={defaults.main}
						onSubmit={value => {
							const main = value.trim() || defaults.main;
							setPhase(phase.mode === 'git-flow' ? {name: 'dev', mode: phase.mode, main} : {name: 'version', mode: phase.mode, main, dev: main});
						}}
					/>
				</Box>
			</Interactive>
		);
	}

	if (phase.name === 'dev') {
		return (
			<Interactive hint="Use gfn init --yes.">
				<Box flexDirection="column">
					<Text>Integration (develop) branch name (default: develop)</Text>
					<EditorInput
						key="dev"
						onCancel={() => setPhase({name: 'error', message: 'Cancelled — nothing changed.'})}
						placeholder="develop"
						onSubmit={value => {
							const dev = value.trim() || 'develop';
							setPhase({name: 'version', mode: phase.mode, main: phase.main, dev});
						}}
					/>
				</Box>
			</Interactive>
		);
	}

	if (phase.name === 'version') {
		return (
			<Interactive hint="Use gfn init --yes.">
				<Box flexDirection="column">
					<Text>Initial version (default: {defaults.version})</Text>
					<EditorInput
						key="version"
						onCancel={() => setPhase({name: 'error', message: 'Cancelled — nothing changed.'})}
						placeholder={defaults.version}
						onSubmit={value => {
							const version = value.trim() || defaults.version;
							setPhase({
								name: 'confirm',
								config: {
									version,
									mode: phase.mode,
									branches: {main: phase.main, dev: phase.dev},
									prefixes: {feature: 'feature/', release: 'release/', hotfix: 'hotfix/'},
									versionFiles: fs.existsSync('package.json') ? ['package.json'] : [],
									agents: [],
								},
							});
						}}
					/>
				</Box>
			</Interactive>
		);
	}

	if (phase.name === 'confirm') {
		const {config} = phase;
		return (
			<Interactive hint="Use gfn init --yes.">
				<Box flexDirection="column">
					<Text bold>Initialize gfn with:</Text>
					<Text>  mode:     {config.mode}</Text>
					<Text>  main:    {config.branches.main}</Text>
					{config.mode === 'git-flow' ? <Text>  dev:      {config.branches.dev}</Text> : undefined}
					<Text>  version:  {config.version}</Text>
					<Box marginTop={1} gap={1}>
						<Text>Proceed?</Text>
						<EscCancel onCancel={() => setPhase({name: 'error', message: 'Cancelled — nothing changed.'})} />
						<ConfirmInput
							defaultChoice="confirm"
							onConfirm={() => setPhase({name: 'run', config})}
							onCancel={() => setPhase({name: 'error', message: 'Aborted.'})}
						/>
					</Box>
				</Box>
			</Interactive>
		);
	}

	if (phase.name === 'run') {
		const {config} = phase;
		const steps: Step[] = [
			{
				title: 'Write .gfnrc.json',
				run: async () => {
					await saveConfig(config);
				},
			},
			{
				title: 'Scaffold specs/ workspace',
				run: async () => {
					const root = await repoRoot();
					const dir = path.join(root, 'specs');
					fs.mkdirSync(dir, {recursive: true});
					const readme = path.join(dir, 'README.md');
					if (!fs.existsSync(readme)) {
						fs.writeFileSync(readme, specsReadme());
					}
				},
			},
			{
				title: `Ensure main branch "${config.branches.main}"`,
				run: async () => {
					if (!(await hasCommits())) {
						// Unborn HEAD: the initial commit below creates the branch.
						const current = await currentBranch();
						if (current && current !== config.branches.main) {
							await git(['checkout', '-b', config.branches.main]);
							return 'created (unborn)';
						}

						return 'no commits yet — initial commit will create it';
					}

					if (await branchExists(config.branches.main)) {
						const current = await currentBranch();
						if (current !== config.branches.main) {
							await git(['checkout', config.branches.main]);
							return 'checked out';
						}

						return 'already exists';
					}

					await git(['checkout', '-b', config.branches.main]);
					return 'created';
				},
			},
			{
				title: 'Commit gfn scaffolding on main',
				run: async () => {
					await git(['add', '.gfnrc.json', 'specs']);
					const staged = await git(['diff', '--cached', '--name-only']);
					if (!staged) {
						return 'nothing to commit';
					}

					if (await hasCommits()) {
						await git(['commit', '-m', 'chore: initialize gfn workflow']);
					} else {
						await git(['commit', '-m', 'chore: initialize repository with gfn workflow']);
					}

					return 'committed';
				},
			},
			...(config.mode === 'git-flow'
				? [
						{
							title: `Ensure dev branch "${config.branches.dev}"`,
							run: async () => {
								if (!(await branchExists(config.branches.main))) {
									return 'main not ready — create it manually';
								}

								if (await branchExists(config.branches.dev)) {
									return 'already exists';
								}

								await git(['branch', config.branches.dev, config.branches.main]);
								return 'created from main (includes gfn config)';
							},
						} satisfies Step,
					]
				: []),
		];

		return (
			<Box flexDirection="column">
				<TaskRunner steps={steps} onFinish={error => setPhase(error ? {name: 'error', message: error.message} : {name: 'done'})} />
			</Box>
		);
	}

	return (
		<Box flexDirection="column">
			<Success>gfn initialized. Next: gfn install agent — or jump straight in with gfn feature start.</Success>
			<Hint>Tip: commit .gfnrc.json and specs/ so the whole team (human or agent) shares the workflow.</Hint>
		</Box>
	);
}
