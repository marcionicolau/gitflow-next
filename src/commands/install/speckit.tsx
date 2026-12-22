import React, {useEffect, useState} from 'react';
import {Box, Text} from 'ink';
import {ConfirmInput, Spinner} from '@inkjs/ui';
import fs from 'node:fs';
import path from 'node:path';
import {execa} from 'execa';
import {isInsideRepo, repoRoot} from '../../lib/git.js';
import {Failure, Hint, Success, TaskRunner, type Step} from '../../lib/ui.js';

// Minimal git extension config written when none exists yet.
const freshConfig = `# Git Branching Workflow Extension Configuration
# Interop settings managed by gfn — spec-kit branches land in gfn's feature/*
# namespace and auto-commits use conventional commit messages.

branch_numbering: sequential
branch_template: ""
branch_prefix: "feature"
init_commit_message: "chore: initial commit"
commit_style: conventional

auto_commit:
  default: true
`;

// Keys gfn manages in an existing git-config.yml.
const managedKeys: Array<{key: string; value: string}> = [
	{key: 'branch_prefix', value: '"feature"'},
	{key: 'commit_style', value: 'conventional'},
];

function patchConfig(existing: string): {content: string; patched: string[]} {
	let content = existing;
	const patched: string[] = [];

	for (const {key, value} of managedKeys) {
		const pattern = new RegExp(`^${key}:.*$`, 'm');
		if (pattern.test(content)) {
			const current = content.match(pattern)![0];
			const desired = `${key}: ${value}`;
			if (current.trim() !== desired) {
				content = content.replace(pattern, desired);
				patched.push(`${key} → ${value}`);
			}
		} else {
			content = `${content.trimEnd()}\n${key}: ${value}\n`;
			patched.push(`${key} → ${value} (added)`);
		}
	}

	return {content, patched};
}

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
			<Box flexDirection="column">
				<Text bold>Enable spec-kit (github/spec-kit) interop:</Text>
				<Text>  · write/patch .specify/extensions/git/git-config.yml</Text>
				<Text>  · branch_prefix → feature — spec-kit branches land in gfn's feature/* namespace</Text>
				<Text>  · commit_style → conventional — spec-kit auto-commits follow conventional commits</Text>
				{phase.speckitPresent ? undefined : (
					<Text color="yellow">  note: .specify/ not found — config is pre-seeded; bootstrap instructions follow</Text>
				)}
				<Box marginTop={1}>
					<ConfirmInput
						defaultChoice="confirm"
						onConfirm={() => setPhase({name: 'run', root: phase.root})}
						onCancel={() => setPhase({name: 'skip'})}
					/>
				</Box>
			</Box>
		);
	}

	if (phase.name === 'run') {
		const configRel = path.join('.specify', 'extensions', 'git', 'git-config.yml');
		const steps: Step[] = [
			{
				title: `Write/patch ${configRel}`,
				run: async () => {
					const fullPath = path.join(phase.root, configRel);
					if (fs.existsSync(fullPath)) {
						const existing = fs.readFileSync(fullPath, 'utf8');
						const {content, patched} = patchConfig(existing);
						if (patched.length === 0) {
							return 'already aligned';
						}

						fs.writeFileSync(fullPath, content);
						return patched.join(', ');
					}

					fs.mkdirSync(path.dirname(fullPath), {recursive: true});
					fs.writeFileSync(fullPath, freshConfig);
					return 'created';
				},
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
							await execa('specify', ['--version']);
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
