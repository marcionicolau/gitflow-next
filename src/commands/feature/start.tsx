import React, {useEffect, useState} from 'react';
import {Box, Text} from 'ink';
import {ConfirmInput, Spinner} from '@inkjs/ui';
import zod from 'zod';
import {argument} from 'pastel';
import {type Gf2Config, integrationBranch, requireConfig} from '../../lib/config.js';
import {branchExists, currentBranch, git, isWorkingTreeClean} from '../../lib/git.js';
import {allocSpecId, kebabCase, scaffoldSpec} from '../../lib/specs.js';
import {Failure, Hint, Success, TaskRunner, type Step} from '../../lib/ui.js';
import {EditorInput} from '../../lib/tui/editorInput.js';
import {Chrome, KeyHints} from '../../lib/tui/chrome.js';
import {EscCancel} from '../../lib/tui/cancel.js';
import {Interactive} from '../../lib/tui/interactive.js';

export const args = zod.tuple([
	zod
		.string()
		.optional()
		.describe(
			argument({
				name: 'name',
				description: 'Feature name (kebab-case)',
			}),
		),
]);

export const options = zod.object({
	spec: zod.boolean().default(true).describe('Scaffold a spec (use --no-spec to skip)'),
});

type Props = {
	args: zod.infer<typeof args>;
	options: zod.infer<typeof options>;
};

type Phase =
	| {name: 'load'}
	| {name: 'name'; config: Gf2Config}
	| {name: 'spec'; config: Gf2Config; feature: string}
	| {name: 'run'; config: Gf2Config; feature: string; withSpec: boolean; specId?: string}
	| {name: 'done'; branch: string; specDir?: string}
	| {name: 'error'; message: string};

export default function FeatureStart({args: [nameArg], options: opts}: Props) {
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

			const base = integrationBranch(config);
			const current = await currentBranch();
			if (current.startsWith(config.prefixes.feature)) {
				setPhase({name: 'error', message: `Already on feature branch "${current}" — finish it first.`});
				return;
			}

			if (!(await branchExists(base))) {
				setPhase({name: 'error', message: `Integration branch "${base}" does not exist.`});
				return;
			}

			if (nameArg) {
				const feature = kebabCase(nameArg);
				if (!opts.spec) {
					setPhase({name: 'run', config, feature, withSpec: false});
				} else {
					const {id} = await allocSpecId(feature);
					setPhase({name: 'run', config, feature, withSpec: true, specId: id});
				}
			} else {
				setPhase({name: 'name', config});
			}
		})();
	}, [nameArg, opts.spec]);

	if (phase.name === 'load') {
		return <Spinner label="Checking repository…" />;
	}

	if (phase.name === 'error') {
		return <Failure>{phase.message}</Failure>;
	}

	if (phase.name === 'name') {
		return (
			<Interactive hint="Pass the feature name.">
				<Box flexDirection="column">
					<Chrome />
					<Text bold>Feature name</Text>
					<EditorInput onCancel={() => setPhase({name: 'error', message: 'Cancelled — nothing changed.'})} historyKind="feature-name" placeholder="e.g. user-auth" onSubmit={value => {
						const feature = kebabCase(value);
						if (!feature) {
							setPhase({name: 'error', message: 'Feature name must contain at least one letter or digit.'});
							return;
						}

						if (!opts.spec) {
							setPhase({name: 'run', config: phase.config, feature, withSpec: false});
						} else {
							setPhase({name: 'spec', config: phase.config, feature});
						}
					}} />
					<KeyHints>↑/↓ history · enter submit · esc cancel</KeyHints>
				</Box>
			</Interactive>
		);
	}

	if (phase.name === 'spec') {
		return (
			<Interactive hint="Pass the feature name.">
				<Box flexDirection="column">
					<Chrome />
					<Box gap={1}>
						<Text>Create a spec scaffold in specs/ for</Text>
						<Text bold color="cyan">{phase.feature}</Text>
						<Text>?</Text>
						<EscCancel onCancel={() => setPhase({name: 'error', message: 'Cancelled — nothing changed.'})} />
						<ConfirmInput
							defaultChoice="confirm"
							onConfirm={() => {
							allocSpecId(phase.feature).then(({id}) =>
								setPhase({name: 'run', config: phase.config, feature: phase.feature, withSpec: true, specId: id}),
							);
						}}
							onCancel={() => setPhase({name: 'run', config: phase.config, feature: phase.feature, withSpec: false})}
						/>
					</Box>
					<Hint>Spec-driven development: spec.md → plan.md → tasks.md guide the implementing agent.</Hint>
				</Box>
			</Interactive>
		);
	}

	if (phase.name === 'run') {
		const {config, feature, withSpec, specId} = phase;
		// spec-kit git extension convention: branch carries the feature number
		// (feature/NNN-slug), matching specs/NNN-slug one-to-one.
		const branchSuffix = withSpec && specId ? specId : feature;
		const branch = `${config.prefixes.feature}${branchSuffix}`;
		const base = integrationBranch(config);
		let specDir: string | undefined;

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
			...(withSpec
				? [
						{
							title: 'Scaffold spec + commit',
							run: async () => {
								specDir = await scaffoldSpec(feature, specId);
								await git(['add', 'specs']);
								await git(['commit', '-m', `chore(spec): scaffold spec for ${feature}`]);
								return specDir;
							},
						} satisfies Step,
					]
				: []),
		];

		return (
			<TaskRunner
				steps={steps}
				onFinish={error =>
					setPhase(error ? {name: 'error', message: error.message} : {name: 'done', branch, specDir})
				}
			/>
		);
	}

	return (
		<Box flexDirection="column">
			<Success>
				Feature branch {phase.branch} ready{phase.specDir ? ` — spec at ${phase.specDir}` : ''}.
			</Success>
			<Hint>Fill in spec.md, plan.md and tasks.md, then implement task by task. Finish with: gfn feature finish</Hint>
		</Box>
	);
}
