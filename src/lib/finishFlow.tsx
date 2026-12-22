import React, {useEffect, useState} from 'react';
import {Box, Text} from 'ink';
import {ConfirmInput, Select, Spinner} from '@inkjs/ui';
import {type Gf2Config, requireConfig} from './config.js';
import {currentBranch, git, isWorkingTreeClean, listBranches} from './git.js';
import {analyzeCommits, type CommitAnalysis} from './conventional.js';
import {Failure, Success, TaskRunner, type Step} from './ui.js';
import type {FlowKind} from './startFlow.js';
import {EscCancel} from './tui/cancel.js';
import {Interactive} from './tui/interactive.js';


async function analyzeBranch(config: Gf2Config, branch: string): Promise<CommitAnalysis | undefined> {
	try {
		const out = await git(['log', `${config.branches.main}..${branch}`, '--format=%s']);
		const subjects = out ? out.split('\n').filter(Boolean) : [];
		return analyzeCommits(subjects);
	} catch {
		return undefined;
	}
}

type Phase =
	| {name: 'load'}
	| {name: 'pick'; config: Gf2Config; branches: string[]}
	| {name: 'confirm'; config: Gf2Config; branch: string; analysis?: CommitAnalysis}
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
				const analysis = await analyzeBranch(config, current);
				setPhase({name: 'confirm', config, branch: current, analysis});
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
			<Interactive hint="Finishing is confirmed by hand: run it in a terminal.">
				<Box flexDirection="column">
					<Text bold>Which {kind} branch do you want to finish?</Text>
					<EscCancel onCancel={() => setPhase({name: 'error', message: 'Cancelled — nothing changed.'})} />
					<Select
						options={phase.branches.map(b => ({label: b, value: b}))}
						onChange={branch => {
							analyzeBranch(phase.config, branch).then(analysis =>
								setPhase({name: 'confirm', config: phase.config, branch, analysis}),
							);
						}}
					/>
				</Box>
			</Interactive>
		);
	}

	if (phase.name === 'confirm') {
		const version = phase.branch.slice(phase.config.prefixes[kind].length);
		const violations = phase.analysis ? phase.analysis.counts.feat + phase.analysis.counts.breaking : 0;
		const showHotfixWarning = kind === 'hotfix' && violations > 0;
		return (
			<Interactive hint="Finishing is confirmed by hand: run it in a terminal.">
				<Box flexDirection="column">
					{showHotfixWarning ? (
						<Box flexDirection="column" marginBottom={1}>
							<Text color="yellow" bold>
								⚠ Hotfix policy warning: this branch contains {violations}{' '}
								{phase.analysis!.counts.breaking > 0 ? 'breaking/' : ''}feat commit(s).
							</Text>
							<Text color="yellow">
								Hotfixes are production patches — only fix/perf commits belong here.
								{phase.analysis!.counts.breaking > 0 ? ' A breaking change in a patch release violates semver.' : ''}
							</Text>
							<Text dimColor>Finishing anyway merges them into a patch release. Default is No.</Text>
						</Box>
					) : undefined}
					<Text>
						Finish <Text color="cyan" bold>{phase.branch}</Text>: merge into{' '}
						<Text color="green" bold>{phase.config.branches.main}</Text>, tag{' '}
						<Text color="magenta" bold>v{version}</Text>
						{phase.config.mode === 'git-flow' ? (
							<>
								, backmerge into <Text color="green" bold>{phase.config.branches.dev}</Text>
							</>
						) : undefined}{' '}
						and delete the branch?
					</Text>
					<EscCancel onCancel={() => setPhase({name: 'error', message: 'Cancelled — nothing changed.'})} />
					<ConfirmInput
						defaultChoice={showHotfixWarning ? 'cancel' : 'confirm'}
						onConfirm={() => setPhase({name: 'run', config: phase.config, branch: phase.branch})}
						onCancel={() => setPhase({name: 'error', message: 'Aborted.'})}
					/>
				</Box>
			</Interactive>
		);
	}

	if (phase.name === 'run') {
		const {config, branch} = phase;
		const version = branch.slice(config.prefixes[kind].length);
		const tag = `v${version}`;
		const steps: Step[] = [
			{
				title: `Check out ${config.branches.main}`,
				run: async () => {
					await git(['checkout', config.branches.main]);
				},
			},
			{
				title: `Merge ${branch} (--no-ff)`,
				run: async () => {
					await git(['merge', '--no-ff', branch, '-m', `Merge branch '${branch}' into ${config.branches.main}`]);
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
