import React, {useEffect, useState} from 'react';
import {Box, Text} from 'ink';
import {ConfirmInput, Spinner} from '@inkjs/ui';
import fs from 'node:fs';
import path from 'node:path';
import {git, repoRoot} from '../../lib/git.js';
import {commitTypeNames} from '../../lib/conventional.js';
import {Failure, Hint, Success} from '../../lib/ui.js';
import {EscCancel} from '../../lib/tui/cancel.js';
import {Interactive} from '../../lib/tui/interactive.js';

const hookScript = `#!/bin/sh
# gfn commit-msg hook — validates conventional commit format
# Types per @commitlint/config-conventional: ${commitTypeNames.join(' ')}

msg_file="$1"
header=$(head -n 1 "$msg_file")

# Allow merge commits created by git itself
case "$header" in
  Merge\\ *) exit 0 ;;
esac

pattern='^(feat|fix|perf|refactor|docs|style|test|build|ci|chore|revert)(\\([a-z0-9._/-]+\\))?(!)?: .+'

if ! echo "$header" | grep -qE "$pattern"; then
  echo "gfn: rejected non-conventional commit message:" >&2
  echo "  $header" >&2
  echo "" >&2
  echo "Expected: <type>(<scope>)[!]: <message>" >&2
  echo "Types:    ${commitTypeNames.join(' ')}" >&2
  echo "Example:  feat(auth): add login endpoint" >&2
  echo "" >&2
  echo "Tip: run gfn commit for a guided commit." >&2
  exit 1
fi
`;

type Phase =
	| {name: 'check'}
	| {name: 'confirm'; hookPath: string; existing: boolean}
	| {name: 'run'; hookPath: string}
	| {name: 'done'; hookPath: string}
	| {name: 'skip'}
	| {name: 'error'; message: string};

export default function InstallHooks() {
	const [phase, setPhase] = useState<Phase>({name: 'check'});

	useEffect(() => {
		(async () => {
			try {
				const root = await repoRoot();
				let hooksDir: string;
				try {
					const custom = await git(['config', '--get', 'core.hooksPath']);
					hooksDir = path.isAbsolute(custom) ? custom : path.join(root, custom);
				} catch {
					hooksDir = path.join(root, '.git', 'hooks');
				}

				const hookPath = path.join(hooksDir, 'commit-msg');
				setPhase({name: 'confirm', hookPath, existing: fs.existsSync(hookPath)});
			} catch {
				setPhase({name: 'error', message: 'Not inside a git repository.'});
			}
		})();
	}, []);

	useEffect(() => {
		if (phase.name !== 'run') {
			return;
		}

		(async () => {
			try {
				fs.mkdirSync(path.dirname(phase.hookPath), {recursive: true});
				fs.writeFileSync(phase.hookPath, hookScript, {mode: 0o755});
				setPhase({name: 'done', hookPath: phase.hookPath});
			} catch (error) {
				setPhase({name: 'error', message: error instanceof Error ? error.message : String(error)});
			}
		})();
	}, [phase]);

	if (phase.name === 'check') {
		return <Spinner label="Locating git hooks directory…" />;
	}

	if (phase.name === 'error') {
		return <Failure>{phase.message}</Failure>;
	}

	if (phase.name === 'skip') {
		return <Text dimColor>Skipped — no hooks installed.</Text>;
	}

	if (phase.name === 'confirm') {
		return (
			<Interactive hint="Run it in a terminal.">
				<Box flexDirection="column">
					<Text>
						Install a <Text bold>commit-msg</Text> hook enforcing conventional commits?
						{phase.existing ? <Text color="yellow"> (an existing hook will be overwritten)</Text> : undefined}
					</Text>
					<EscCancel onCancel={() => setPhase({name: 'skip'})} />
					<ConfirmInput
						defaultChoice="confirm"
						onConfirm={() => setPhase({name: 'run', hookPath: phase.hookPath})}
						onCancel={() => setPhase({name: 'skip'})}
					/>
				</Box>
			</Interactive>
		);
	}

	if (phase.name === 'run') {
		return <Spinner label="Installing hook…" />;
	}

	return (
		<Box flexDirection="column">
			<Success>commit-msg hook installed at {phase.hookPath}</Success>
			<Hint>Hooks are local to each clone — teammates and agents should run gfn install hooks too.</Hint>
		</Box>
	);
}
