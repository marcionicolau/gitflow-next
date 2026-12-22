import React, {useEffect, useState} from 'react';
import {Box, Text} from 'ink';
import {ConfirmInput, Select, Spinner} from '@inkjs/ui';
import {type Gf2Config, requireConfig} from './config.js';
import {currentBranch, git, isWorkingTreeClean, listBranches} from './git.js';
import {Failure, Success, TaskRunner, type Step} from './ui.js';
import type {FlowKind} from './startFlow.js';

type Phase =
	| {name: 'load'}
	| {name: 'pick'; config: Gf2Config; branches: string[]}
	| {name: 'confirm'; config: Gf2Config; branch: string}
	| {name: 'run'; config: Gf2Config; branch: string}
	| {name: 'done'; branch: string; tag: string}
	| {name: 'error'; message: string};

export function FinishFlow({kind}: {kind: FlowKind}) {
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

			if (!(await isWorkingTreeClean())) {
				setPhase({name: 'error', message: 'Working tree has uncommitted changes — commit or stash them first.'});
				return;
			}

			const prefix = config.prefixes[kind];
			const current = await currentBranch();
			if (current.startsWith(prefix)) {
				setPhase({name: 'confirm', config, branch: current});
				return;
			}

			const branches = (await listBranches()).filter(b => b.startsWith(prefix));
			if (branches.length === 0) {
				setPhase({name: 'error', message: `No ${kind} branches exist.`});
				return;
			}

			setPhase({name: 'pick', config, branches});
		})();
	}, [kind]);

	if (phase.name === 'load') {
		return <Spinner label="Checking repository…" />;
	}

	if (phase.name === 'error') {
		return <Failure>{phase.message}</Failure>;
	}

	if (phase.name === 'pick') {
		return (
			<Box flexDirection="column">
				<Text bold>Which {kind} branch do you want to finish?</Text>
				<Select
					options={phase.branches.map(b => ({label: b, value: b}))}
					onChange={branch => setPhase({name: 'confirm', config: phase.config, branch})}
				/>
			</Box>
		);
	}

	if (phase.name === 'confirm') {
		const version = phase.branch.slice(phase.config.prefixes[kind].length);
		return (
			<Box flexDirection="column">
				<Text>
					Finish <Text color="cyan" bold>{phase.branch}</Text>: merge into{' '}
					<Text color="green" bold>{phase.config.branches.trunk}</Text>, tag{' '}
					<Text color="magenta" bold>v{version}</Text>
					{phase.config.mode === 'git-flow' ? (
						<>
							, backmerge into <Text color="green" bold>{phase.config.branches.dev}</Text>
						</>
					) : undefined}{' '}
					and delete the branch?
				</Text>
				<ConfirmInput
					defaultChoice="confirm"
					onConfirm={() => setPhase({name: 'run', config: phase.config, branch: phase.branch})}
					onCancel={() => setPhase({name: 'error', message: 'Aborted.'})}
				/>
			</Box>
		);
	}

	if (phase.name === 'run') {
		const {config, branch} = phase;
		const version = branch.slice(config.prefixes[kind].length);
		const tag = `v${version}`;
		const steps: Step[] = [
			{
				title: `Check out ${config.branches.trunk}`,
				run: async () => {
					await git(['checkout', config.branches.trunk]);
				},
			},
			{
				title: `Merge ${branch} (--no-ff)`,
				run: async () => {
					await git(['merge', '--no-ff', branch, '-m', `Merge branch '${branch}' into ${config.branches.trunk}`]);
				},
			},
			{
				title: `Tag ${tag}`,
				run: async () => {
					await git(['tag', '-a', tag, '-m', `${kind} ${version}`]);
				},
			},
			...(config.mode === 'git-flow'
				? [
						{
							title: `Backmerge into ${config.branches.dev}`,
							run: async () => {
								await git(['checkout', config.branches.dev]);
								await git(['merge', '--no-ff', branch, '-m', `Merge branch '${branch}' into ${config.branches.dev}`]);
							},
						} satisfies Step,
					]
				: []),
			{
				title: `Delete ${branch}`,
				run: async () => {
					await git(['branch', '-d', branch]);
				},
			},
		];

		return (
			<TaskRunner
				steps={steps}
				onFinish={error => setPhase(error ? {name: 'error', message: error.message} : {name: 'done', branch, tag})}
			/>
		);
	}

	return (
		<Box flexDirection="column">
			<Success>
				{phase.branch} finished — tagged {phase.tag}.
			</Success>
			<Text dimColor>Push everything: git push origin --all --tags</Text>
		</Box>
	);
}
