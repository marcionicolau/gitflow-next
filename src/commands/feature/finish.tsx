import React, {useEffect, useState} from 'react';
import {Box, Text} from 'ink';
import {ConfirmInput, Select, Spinner} from '@inkjs/ui';
import {type Gf2Config, integrationBranch, requireConfig} from '../../lib/config.js';
import {currentBranch, git, isWorkingTreeClean, listBranches} from '../../lib/git.js';
import {Failure, Hint, Success, TaskRunner, type Step} from '../../lib/ui.js';
import {EscCancel} from '../../lib/tui/cancel.js';

type Phase =
	| {name: 'load'}
	| {name: 'pick'; config: Gf2Config; branches: string[]}
	| {name: 'confirm'; config: Gf2Config; branch: string}
	| {name: 'run'; config: Gf2Config; branch: string}
	| {name: 'done'; branch: string; base: string}
	| {name: 'error'; message: string};

export default function FeatureFinish() {
	const [phase, setPhase] = useState<Phase>({name: 'load'});
	const [keepBranch, setKeepBranch] = useState(false);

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

			const current = await currentBranch();
			if (current.startsWith(config.prefixes.feature)) {
				setPhase({name: 'confirm', config, branch: current});
				return;
			}

			const features = (await listBranches()).filter(b => b.startsWith(config.prefixes.feature));
			if (features.length === 0) {
				setPhase({name: 'error', message: 'No feature branches exist.'});
				return;
			}

			setPhase({name: 'pick', config, branches: features});
		})();
	}, []);

	if (phase.name === 'load') {
		return <Spinner label="Checking repository…" />;
	}

	if (phase.name === 'error') {
		return <Failure>{phase.message}</Failure>;
	}

	if (phase.name === 'pick') {
		return (
			<Box flexDirection="column">
				<Text bold>Which feature branch do you want to finish?</Text>
				<EscCancel onCancel={() => setPhase({name: 'error', message: 'Cancelled — nothing changed.'})} />
				<Select
					options={phase.branches.map(b => ({label: b, value: b}))}
					onChange={branch => setPhase({name: 'confirm', config: phase.config, branch})}
				/>
			</Box>
		);
	}

	if (phase.name === 'confirm') {
		const base = integrationBranch(phase.config);
		return (
			<Box flexDirection="column">
				<Text>
					Merge <Text color="cyan" bold>{phase.branch}</Text> into <Text color="green" bold>{base}</Text> with --no-ff and delete the feature branch?
				</Text>
				<Box gap={1}>
					<EscCancel onCancel={() => setPhase({name: 'error', message: 'Cancelled — nothing changed.'})} />
					<ConfirmInput
						defaultChoice="confirm"
						onConfirm={() => setPhase({name: 'run', config: phase.config, branch: phase.branch})}
						onCancel={() => setPhase({name: 'error', message: 'Aborted.'})}
					/>
				</Box>
				<Hint>If the merge conflicts, resolve manually, commit, and re-run gfn feature finish.</Hint>
			</Box>
		);
	}

	if (phase.name === 'run') {
		const {config, branch} = phase;
		const base = integrationBranch(config);
		const steps: Step[] = [
			{
				title: `Check out ${base}`,
				run: async () => {
					await git(['checkout', base]);
				},
			},
			{
				title: `Merge ${branch} (--no-ff)`,
				run: async () => {
					await git(['merge', '--no-ff', branch, '-m', `Merge branch '${branch}'`]);
				},
			},
			{
				title: `Delete ${branch}`,
				run: async () => {
					if (keepBranch) {
						return 'kept';
					}

					await git(['branch', '-d', branch]);
				},
			},
		];

		return (
			<TaskRunner
				steps={steps}
				onFinish={error => setPhase(error ? {name: 'error', message: error.message} : {name: 'done', branch, base})}
			/>
		);
	}

	return (
		<Box flexDirection="column">
			<Success>
				{phase.branch} merged into {phase.base}.
			</Success>
			<Hint>Push when ready: git push origin {phase.base}</Hint>
		</Box>
	);
}
