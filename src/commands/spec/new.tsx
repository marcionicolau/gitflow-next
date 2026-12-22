import React, {useEffect, useState} from 'react';
import {Box, Text} from 'ink';
import {Spinner} from '@inkjs/ui';
import zod from 'zod';
import {argument} from 'pastel';
import {git, isInsideRepo} from '../../lib/git.js';
import {kebabCase, scaffoldSpec} from '../../lib/specs.js';
import {Failure, Success} from '../../lib/ui.js';
import {EditorInput} from '../../lib/tui/editorInput.js';
import {Chrome, KeyHints} from '../../lib/tui/chrome.js';
import {Interactive} from '../../lib/tui/interactive.js';

export const args = zod.tuple([
	zod
		.string()
		.optional()
		.describe(
			argument({
				name: 'name',
				description: 'Spec name (kebab-case)',
			}),
		),
]);

type Props = {
	args: zod.infer<typeof args>;
};

type Phase =
	| {name: 'input'}
	| {name: 'run'; specName: string}
	| {name: 'done'; dir: string}
	| {name: 'error'; message: string};

export default function SpecNew({args: [nameArg]}: Props) {
	const [phase, setPhase] = useState<Phase>(() => {
		const slug = nameArg ? kebabCase(nameArg) : '';
		return slug ? {name: 'run', specName: slug} : {name: 'input'};
	});

	useEffect(() => {
		if (phase.name !== 'run') {
			return;
		}

		(async () => {
			if (!(await isInsideRepo())) {
				setPhase({name: 'error', message: 'Not inside a git repository.'});
				return;
			}

			try {
				const dir = await scaffoldSpec(phase.specName);
				setPhase({name: 'done', dir});
			} catch (error) {
				setPhase({name: 'error', message: error instanceof Error ? error.message : String(error)});
			}
		})();
	}, [phase]);

	if (phase.name === 'input') {
		return (
			<Interactive hint="Pass the spec name.">
				<Box flexDirection="column">
				<Chrome />
					<Text bold>Spec name</Text>
					<EditorInput
					historyKind="spec-name"
						onCancel={() => setPhase({name: 'error', message: 'Cancelled — nothing changed.'})}
						placeholder="e.g. user-auth"
						onSubmit={value => {
							const slug = kebabCase(value);
							if (!slug) {
								setPhase({name: 'error', message: 'Spec name must contain at least one letter or digit.'});
								return;
							}

							setPhase({name: 'run', specName: slug});
						}}
					/>
				</Box>
			</Interactive>
		);
	}

	if (phase.name === 'run') {
		return <Spinner label="Scaffolding spec…" />;
	}

	if (phase.name === 'error') {
		return <Failure>{phase.message}</Failure>;
	}

	return (
		<Box flexDirection="column">
			<Success>Spec scaffolded at {phase.dir}</Success>
			<Text dimColor>spec.md — what/why · plan.md — how · tasks.md — ordered verifiable steps</Text>
		</Box>
	);
}
