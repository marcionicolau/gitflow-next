import React, {useEffect, useState} from 'react';
import {Box, Text} from 'ink';
import {Select, Spinner} from '@inkjs/ui';
import {type Gf2Config, integrationBranch, requireConfig, saveConfig} from './config.js';
import {branchExists, currentBranch, git, isWorkingTreeClean} from './git.js';
import {type BumpType, nextVersion, writeVersion} from './version.js';
import {analyzeCommits, commitsSinceLastTag, type CommitAnalysis} from './conventional.js';
import {updateChangelog} from './changelog.js';
import {Failure, Hint, Success, TaskRunner, type Step} from './ui.js';
import {EscCancel} from './tui/cancel.js';
import {Interactive} from './tui/interactive.js';

export type FlowKind = 'release' | 'hotfix';

type Phase =
	| {name: 'load'}
	| {name: 'bump'; config: Gf2Config; analysis?: CommitAnalysis}
	| {name: 'run'; config: Gf2Config; version: string}
	| {name: 'done'; branch: string; version: string}
	| {name: 'error'; message: string};

export function StartFlow({kind, bump, changelog = true}: {kind: FlowKind; bump?: BumpType; changelog?: boolean}) {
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
				setPhase({name: 'error', message: `Already on ${kind} branch "${current}" — finish it first.`});
				return;
			}

			const base = kind === 'hotfix' ? config.branches.main : integrationBranch(config);
			if (!(await branchExists(base))) {
				setPhase({name: 'error', message: `Base branch "${base}" does not exist.`});
				return;
			}

			if (bump) {
				setPhase({name: 'run', config, version: nextVersion(config.version, bump)});
			} else {
				const subjects = await commitsSinceLastTag();
				const analysis = analyzeCommits(subjects);
				setPhase({name: 'bump', config, analysis});
			}
		})();
	}, [bump, kind]);

	if (phase.name === 'load') {
		return <Spinner label="Checking repository…" />;
	}

	if (phase.name === 'error') {
		return <Failure>{phase.message}</Failure>;
	}

	if (phase.name === 'bump') {
		const {config} = phase;
		const bumps: BumpType[] = kind === 'hotfix' ? ['patch'] : ['minor', 'patch', 'major'];
		const analysis = phase.analysis;
		const suggested = kind === 'hotfix' ? 'patch' : analysis?.suggested;
		const ordered = suggested ? [suggested, ...bumps.filter(b => b !== suggested)] : bumps;
		const seen = new Set<string>();
		const options = ordered
			.filter(value => {
				if (seen.has(value)) return false;
				seen.add(value);
				return true;
			})
			.map(value => ({
				label: `${value} → ${nextVersion(config.version, value)}${value === suggested && kind === 'release' ? '  ← suggested' : ''}`,
				value: nextVersion(config.version, value),
			}));

		return (
			<Interactive hint={`Pass --bump ${kind === 'hotfix' ? 'patch' : 'major, minor or patch'}.`}>
				<Box flexDirection="column">
					<Text bold>
						Current version: {config.version} — select the semver bump for this {kind}
					</Text>
					{kind === 'hotfix' ? undefined : (
						<Hint>major = breaking · minor = features · patch = fixes</Hint>
					)}
					{kind === 'release' && analysis ? (
						<Hint>
							Since last tag: {analysis.counts.feat} feat · {analysis.counts.fix} fix/perf · {analysis.counts.breaking} breaking · {analysis.counts.other} other
							{analysis.total > 0 && analysis.convTotal / Math.max(analysis.total, 1) < 0.5 ? ' — many non-conventional commits, verify manually' : ''}
						</Hint>
					) : undefined}
					<EscCancel onCancel={() => setPhase({name: 'error', message: 'Cancelled — nothing changed.'})} />
					<Select options={options} onChange={version => setPhase({name: 'run', config, version})} />
				</Box>
			</Interactive>
		);
	}

	if (phase.name === 'run') {
		const {config, version} = phase;
		const branch = `${config.prefixes[kind]}${version}`;
		const base = kind === 'hotfix' ? config.branches.main : integrationBranch(config);

		const steps: Step[] = [
			{
				title: `Check out ${base}`,
				run: async () => {
					await git(['checkout', base]);
				},
			},
			{
				title: `Create branch ${branch}`,
				run: async () => {
					if (await branchExists(branch)) {
						throw new Error(`Branch "${branch}" already exists.`);
					}

					await git(['checkout', '-b', branch]);
				},
			},
			{
				title: `Bump version to ${version}`,
				run: async () => {
					const updated = await writeVersion(config, version);
					await saveConfig({...config, version});
					return updated.length > 0 ? `updated: ${updated.join(', ')}` : '.gfnrc.json only';
				},
			},
			{
				title: 'Commit version bump',
				run: async () => {
					await git(['add', '-A']);
					await git(['commit', '-m', `chore(${kind}): bump version to ${version}`]);
				},
			},
		];

		if (changelog) {
			steps.push(
				{
					title: 'Update CHANGELOG.md',
					run: async () => updateChangelog(version),
				},
				{
					title: 'Commit changelog',
					run: async () => {
						const status = await git(['status', '--porcelain', 'CHANGELOG.md']);
						if (!status) {
							return 'no changes';
						}

						await git(['add', 'CHANGELOG.md']);
						await git(['commit', '-m', `docs(changelog): update for ${version}`]);
					},
				},
			);
		}

		return (
			<TaskRunner
				steps={steps}
				onFinish={error =>
					setPhase(error ? {name: 'error', message: error.message} : {name: 'done', branch, version})
				}
			/>
		);
	}

	return (
		<Box flexDirection="column">
			<Success>
				{kind} branch {phase.branch} ready at v{phase.version}.
			</Success>
			<Hint>
				{kind === 'release'
					? 'Polish release notes/changelog on this branch, then run: gfn release finish'
					: 'Apply the fix, commit, then run: gfn hotfix finish'}
			</Hint>
		</Box>
	);
}
