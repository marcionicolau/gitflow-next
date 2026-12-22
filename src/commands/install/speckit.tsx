import React, {useEffect, useState} from 'react';
import {Box, Text} from 'ink';
import {ConfirmInput, Spinner} from '@inkjs/ui';
import fs from 'node:fs';
import path from 'node:path';
import {execa} from 'execa';
import {isInsideRepo, repoRoot} from '../../lib/git.js';
import {speckitConfigRelPath, writeSpeckitConfig} from '../../lib/speckit.js';
import {Failure, Hint, Success, TaskRunner, type Step} from '../../lib/ui.js';
import {EscCancel} from '../../lib/tui/cancel.js';
import {Interactive} from '../../lib/tui/interactive.js';

type Phase =
	| {name: 'check'}
	| {name: 'confirm'; root: string; speckitPresent: boolean; configExists: boolean}
	| {name: 'run'; root: string}
	| {name: 'done'; speckitPresent: boolean; specifyCli: boolean}
	| {name: 'skip'}
	| {name: 'error'; message: string};

export default function InstallSpeckit() {
	const [phase, setPhase] = useState<Phase>({name: 'check'});

	useEffect(() => {
		(async () => {
			if (!(await isInsideRepo())) {
				setPhase({name: 'error', message: 'Not inside a git repository.'});
				return;
			}

			const root = await repoRoot();
			const speckitPresent = fs.existsSync(path.join(root, '.specify'));
			const configExists = fs.existsSync(path.join(root, '.specify', 'extensions', 'git', 'git-config.yml'));
			setPhase({name: 'confirm', root, speckitPresent, configExists});
		})();
	}, []);

	if (phase.name === 'check') {
		return <Spinner label="Inspecting repository…" />;
	}

	if (phase.name === 'error') {
		return <Failure>{phase.message}</Failure>;
	}

	if (phase.name === 'skip') {
		return <Text dimColor>Skipped — nothing written.</Text>;
	}

	if (phase.name === 'confirm') {
		return (
			<Interactive hint="Run it in a terminal.">
				<Box flexDirection="column">
					<Text bold>Enable spec-kit (github/spec-kit) interop:</Text>
					<Text>  · write/patch .specify/extensions/git/git-config.yml</Text>
					<Text>  · branch_prefix → feature — spec-kit branches land in gfn's feature/* namespace</Text>
					<Text>  · commit_style → conventional — spec-kit auto-commits follow conventional commits</Text>
					{phase.speckitPresent ? undefined : (
						<Text color="yellow">  note: .specify/ not found — config is pre-seeded; bootstrap instructions follow</Text>
					)}
					<Box marginTop={1}>
						<EscCancel onCancel={() => setPhase({name: 'skip'})} />
						<ConfirmInput
							defaultChoice="confirm"
							onConfirm={() => setPhase({name: 'run', root: phase.root})}
							onCancel={() => setPhase({name: 'skip'})}
						/>
					</Box>
				</Box>
			</Interactive>
		);
	}

	if (phase.name === 'run') {
		const configRel = speckitConfigRelPath;
		const steps: Step[] = [
			{
				title: `Write/patch ${configRel}`,
				run: async () => writeSpeckitConfig(phase.root),
			},
		];

		return (
			<TaskRunner
				steps={steps}
				onFinish={error => {
					if (error) {
						setPhase({name: 'error', message: error.message});
						return;
					}

					(async () => {
						let specifyCli = false;
						try {
							await execa('specify', ['--version'], {cleanup: false});
							specifyCli = true;
						} catch {
							// Not installed.
						}

						setPhase({
							name: 'done',
							speckitPresent: fs.existsSync(path.join(phase.root, '.specify', 'templates')),
							specifyCli,
						});
					})();
				}}
			/>
		);
	}

	return (
		<Box flexDirection="column">
			<Success>spec-kit interop configured.</Success>
			{phase.speckitPresent ? (
				<Hint>
					spec-kit branches (feature/NNN-slug) are now native gfn feature branches — finish them with gfn feature
					finish, release with gfn release start.
				</Hint>
			) : (
				<>
					<Hint>spec-kit is not initialized here yet. Bootstrap it with:</Hint>
					<Text dimColor>  uv tool install specify-cli   # once per machine</Text>
					<Text dimColor>  specify init .                 # inside this repo — see github.github.io/spec-kit</Text>
					<Hint>The interop config above is already in place for when you do.</Hint>
				</>
			)}
			{phase.specifyCli ? undefined : undefined}
		</Box>
	);
}
