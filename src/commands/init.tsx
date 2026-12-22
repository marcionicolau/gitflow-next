import React, {useEffect, useState} from 'react';
import {Box, Text} from 'ink';
import {ConfirmInput, Select, Spinner, TextInput} from '@inkjs/ui';
import zod from 'zod';
import {type Gf2Config, loadConfig, saveConfig} from '../lib/config.js';
import {branchExists, currentBranch, defaultBranch, git, hasCommits, isInsideRepo, repoRoot} from '../lib/git.js';
import {specsReadme} from '../lib/templates/spec.js';
import {Failure, Hint, Success, TaskRunner, type Step} from '../lib/ui.js';
import fs from 'node:fs';
import path from 'node:path';

export const options = zod.object({
	mode: zod.enum(['git-flow', 'trunk']).optional().describe('Workflow mode'),
	yes: zod.boolean().default(false).describe('Accept all defaults, no prompts'),
});

type Props = {
	options: zod.infer<typeof options>;
};

type Phase =
	| {name: 'check'}
	| {name: 'mode'}
	| {name: 'trunk'; mode: Gf2Config['mode']}
	| {name: 'dev'; mode: Gf2Config['mode']; trunk: string}
	| {name: 'version'; mode: Gf2Config['mode']; trunk: string; dev: string}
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
	const [defaults, setDefaults] = useState({trunk: 'main', version: '0.1.0'});

	useEffect(() => {
		(async () => {
			if (!(await isInsideRepo())) {
				setPhase({name: 'error', message: 'Not inside a git repository. Run git init first.'});
				return;
			}

			if (await loadConfig()) {
				setPhase({name: 'error', message: 'gflow is already initialized here (.gflowrc.json exists).'});
				return;
			}

			const detected = await defaultBranch();
			const pkg = await packageVersion();
			const trunkDefault = detected ?? 'main';
			const versionDefault = pkg ?? '0.1.0';
			setDefaults({trunk: trunkDefault, version: versionDefault});

			const build = (mode: Gf2Config['mode'], trunk: string, dev: string, version: string): Gf2Config => ({
				version,
				mode,
				branches: {trunk, dev},
				prefixes: {feature: 'feature/', release: 'release/', hotfix: 'hotfix/'},
				versionFiles: fs.existsSync(path.join(process.cwd(), 'package.json')) ? ['package.json'] : [],
				agents: [],
			});

			if (opts.yes) {
				setPhase({name: 'run', config: build(opts.mode ?? 'git-flow', trunkDefault, 'develop', versionDefault)});
				return;
			}

			if (opts.mode) {
				setPhase({name: 'trunk', mode: opts.mode});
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
			<Box flexDirection="column">
				<Text bold>Choose a workflow mode</Text>
				<Select
					options={[
						{label: 'git-flow — trunk + dev integration branch, release branches (classic, structured)', value: 'git-flow' as const},
						{label: 'trunk — single trunk, short-lived feature branches, tags on trunk (modern, lean)', value: 'trunk' as const},
					]}
					onChange={mode => setPhase({name: 'trunk', mode: mode as Gf2Config['mode']})}
				/>
			</Box>
		);
	}

	if (phase.name === 'trunk') {
		return (
			<Box flexDirection="column">
				<Text>Trunk branch name (default: {defaults.trunk})</Text>
				<TextInput
					placeholder={defaults.trunk}
					onSubmit={value => {
						const trunk = value.trim() || defaults.trunk;
						setPhase(phase.mode === 'git-flow' ? {name: 'dev', mode: phase.mode, trunk} : {name: 'version', mode: phase.mode, trunk, dev: trunk});
					}}
				/>
			</Box>
		);
	}

	if (phase.name === 'dev') {
		return (
			<Box flexDirection="column">
				<Text>Integration (develop) branch name (default: develop)</Text>
				<TextInput
					placeholder="develop"
					onSubmit={value => {
						const dev = value.trim() || 'develop';
						setPhase({name: 'version', mode: phase.mode, trunk: phase.trunk, dev});
					}}
				/>
			</Box>
		);
	}

	if (phase.name === 'version') {
		return (
			<Box flexDirection="column">
				<Text>Initial version (default: {defaults.version})</Text>
				<TextInput
					placeholder={defaults.version}
					onSubmit={value => {
						const version = value.trim() || defaults.version;
						setPhase({
							name: 'confirm',
							config: {
								version,
								mode: phase.mode,
								branches: {trunk: phase.trunk, dev: phase.dev},
								prefixes: {feature: 'feature/', release: 'release/', hotfix: 'hotfix/'},
								versionFiles: fs.existsSync('package.json') ? ['package.json'] : [],
								agents: [],
							},
						});
					}}
				/>
			</Box>
		);
	}

	if (phase.name === 'confirm') {
		const {config} = phase;
		return (
			<Box flexDirection="column">
				<Text bold>Initialize gflow with:</Text>
				<Text>  mode:     {config.mode}</Text>
				<Text>  trunk:    {config.branches.trunk}</Text>
				{config.mode === 'git-flow' ? <Text>  dev:      {config.branches.dev}</Text> : undefined}
				<Text>  version:  {config.version}</Text>
				<Box marginTop={1} gap={1}>
					<Text>Proceed?</Text>
					<ConfirmInput
						defaultChoice="confirm"
						onConfirm={() => setPhase({name: 'run', config})}
						onCancel={() => setPhase({name: 'error', message: 'Aborted.'})}
					/>
				</Box>
			</Box>
		);
	}

	if (phase.name === 'run') {
		const {config} = phase;
		const steps: Step[] = [
			{
				title: 'Write .gflowrc.json',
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
				title: `Ensure trunk branch "${config.branches.trunk}"`,
				run: async () => {
					if (!(await hasCommits())) {
						// Unborn HEAD: the initial commit below creates the branch.
						const current = await currentBranch();
						if (current && current !== config.branches.trunk) {
							await git(['checkout', '-b', config.branches.trunk]);
							return 'created (unborn)';
						}

						return 'no commits yet — initial commit will create it';
					}

					if (await branchExists(config.branches.trunk)) {
						const current = await currentBranch();
						if (current !== config.branches.trunk) {
							await git(['checkout', config.branches.trunk]);
							return 'checked out';
						}

						return 'already exists';
					}

					await git(['checkout', '-b', config.branches.trunk]);
					return 'created';
				},
			},
			{
				title: 'Commit gflow scaffolding on trunk',
				run: async () => {
					await git(['add', '.gflowrc.json', 'specs']);
					const staged = await git(['diff', '--cached', '--name-only']);
					if (!staged) {
						return 'nothing to commit';
					}

					if (await hasCommits()) {
						await git(['commit', '-m', 'chore: initialize gflow workflow']);
					} else {
						await git(['commit', '-m', 'chore: initialize repository with gflow workflow']);
					}

					return 'committed';
				},
			},
			...(config.mode === 'git-flow'
				? [
						{
							title: `Ensure dev branch "${config.branches.dev}"`,
							run: async () => {
								if (!(await branchExists(config.branches.trunk))) {
									return 'trunk not ready — create it manually';
								}

								if (await branchExists(config.branches.dev)) {
									return 'already exists';
								}

								await git(['branch', config.branches.dev, config.branches.trunk]);
								return 'created from trunk (includes gflow config)';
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
			<Success>gflow initialized. Next: gflow install agent — or jump straight in with gflow feature start.</Success>
			<Hint>Tip: commit .gflowrc.json and specs/ so the whole team (human or agent) shares the workflow.</Hint>
		</Box>
	);
}
