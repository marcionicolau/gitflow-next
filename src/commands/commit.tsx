import React, {useEffect, useState} from 'react';
import {Box, Text} from 'ink';
import {ConfirmInput, Spinner} from '@inkjs/ui';
import zod from 'zod';
import {argument} from 'pastel';
import {commitTypes, commitTypeNames, formatCommitHeader, isConventionalCommit, mineScopes, parseCommitHeader} from '../lib/conventional.js';
import {EditorInput} from '../lib/tui/editorInput.js';
import {Chrome, KeyHints} from '../lib/tui/chrome.js';
import {git, isInsideRepo} from '../lib/git.js';
import {Failure, Hint, Success} from '../lib/ui.js';

export const args = zod.tuple([
	zod
		.string()
		.optional()
		.describe(
			argument({
				name: 'message',
				description: 'Commit message (or full conventional header with --type)',
			}),
		),
]);

export const options = zod.object({
	type: zod
		.enum(['feat', 'fix', 'perf', 'refactor', 'docs', 'style', 'test', 'build', 'ci', 'chore', 'revert'])
		.optional()
		.describe('Commit type'),
	scope: zod.string().optional().describe('Commit scope'),
	breaking: zod.boolean().default(false).describe('Mark as breaking change'),
});

type Props = {
	args: zod.infer<typeof args>;
	options: zod.infer<typeof options>;
};

type Draft = {
	type?: string;
	scope?: string;
	message?: string;
	breaking: boolean;
};

type Phase =
	| {name: 'check'}
	| {name: 'type'; draft: Draft}
	| {name: 'scope'; draft: Draft}
	| {name: 'message'; draft: Draft}
	| {name: 'breaking'; draft: Draft}
	| {name: 'run'; header: string}
	| {name: 'done'; header: string}
	| {name: 'error'; message: string};

function nextAfterType(draft: Draft): Phase {
	// A scope passed via CLI is respected as-is; otherwise ask (it's skippable).
	if (draft.scope === undefined) {
		return {name: 'scope', draft};
	}

	return draft.message ? {name: 'breaking', draft} : {name: 'message', draft};
}

export default function Commit({args: [messageArg], options: opts}: Props) {
	const [phase, setPhase] = useState<Phase>({name: 'check'});
	const [scopes, setScopes] = useState<string[]>([]);

	useEffect(() => {
		(async () => {
			if (!(await isInsideRepo())) {
				setPhase({name: 'error', message: 'Not inside a git repository.'});
				return;
			}

			const staged = await git(['diff', '--cached', '--name-only']);
			if (!staged) {
				setPhase({name: 'error', message: 'Nothing staged — git add your changes first.'});
				return;
			}

			const draft: Draft = {
				type: opts.type,
				scope: opts.scope,
				breaking: opts.breaking,
			};

			// A full conventional header passed as the message argument is used as-is.
			if (messageArg && !opts.type && isConventionalCommit(messageArg)) {
				setPhase({name: 'run', header: messageArg});
				return;
			}

			if (messageArg) {
				draft.message = messageArg;
			}

			// Fully specified — no prompts needed (agent-friendly path).
			if (draft.type && draft.message) {
				setPhase({name: 'run', header: formatCommitHeader(draft.type, draft.message, draft.scope, draft.breaking)});
				return;
			}

			setScopes(await mineScopes());

			if (!draft.type) {
				setPhase({name: 'type', draft});
			} else if (!draft.message) {
				setPhase({name: 'message', draft});
			} else {
				setPhase({name: 'scope', draft});
			}
		})();
	}, [messageArg, opts.type, opts.scope, opts.breaking]);

	if (phase.name === 'check') {
		return <Spinner label="Checking staged changes…" />;
	}

	if (phase.name === 'error') {
		return <Failure>{phase.message}</Failure>;
	}

	if (phase.name === 'type') {
		return (
			<Box flexDirection="column">
				<Chrome />
				<Text bold>Commit type</Text>
				<Hint>{commitTypes.map(t => `${t.type}: ${t.description}`).join(' — ')}</Hint>
				<EditorInput
					key="type"
					placeholder="feat"
					suggestions={input => commitTypeNames.filter(t => t.startsWith(input.toLowerCase()))}
					onSubmit={value => {
						const type = value.trim().toLowerCase();
						if (!commitTypeNames.includes(type)) {
							setPhase({name: 'error', message: `Unknown type "${value}" — pick one of: ${commitTypeNames.join(', ')}`});
							return;
						}

						const draft = {...phase.draft, type};
						setPhase(nextAfterType(draft));
					}}
				/>
				<KeyHints>type to filter · tab accept · enter submit · esc dismiss</KeyHints>
			</Box>
		);
	}

	if (phase.name === 'scope') {
		return (
			<Box flexDirection="column">
				<Chrome />
				<Text>Scope (optional — enter to skip, tab accepts suggestion)</Text>
				<EditorInput
					key="scope"
					placeholder="e.g. auth"
					suggestions={scopes}
					historyKind="commit-scope"
					onSubmit={value => {
						const draft = {...phase.draft, scope: value.trim() || undefined};
						setPhase(draft.message ? {name: 'breaking', draft} : {name: 'message', draft});
					}}
				/>
				<KeyHints>tab accept · ↑/↓ history & suggestions · enter submit · esc dismiss</KeyHints>
			</Box>
		);
	}

	if (phase.name === 'message') {
		return (
			<Box flexDirection="column">
				<Chrome />
				<Text>
					Message <Text dimColor>(imperative, lowercase, no period — e.g. "add login endpoint")</Text>
				</Text>
				<EditorInput
					key="message"
					historyKind="commit-message"
					onSubmit={value => {
						const message = value.trim();
						if (!message) {
							setPhase({name: 'error', message: 'Message cannot be empty.'});
							return;
						}

						const draft = {...phase.draft, message};
						setPhase(phase.draft.type ? {name: 'breaking', draft} : {name: 'type', draft});
					}}
				/>
				<KeyHints>↑/↓ history · enter submit</KeyHints>
			</Box>
		);
	}

	if (phase.name === 'breaking') {
		return (
			<Box flexDirection="column">
				<Chrome />
				<Box gap={1}>
					<Text>Breaking change?</Text>
					<ConfirmInput
						defaultChoice="cancel"
						onConfirm={() => finish({...phase.draft, breaking: true})}
						onCancel={() => finish(phase.draft)}
					/>
				</Box>
				<Hint>Breaking changes bump the major version on the next release.</Hint>
			</Box>
		);
	}

	function finish(draft: Draft) {
		if (!draft.type || !draft.message) {
			setPhase({name: 'error', message: 'Type and message are required.'});
			return;
		}

		setPhase({name: 'run', header: formatCommitHeader(draft.type, draft.message, draft.scope, draft.breaking)});
	}

	if (phase.name === 'run') {
		return <CommitRunner header={phase.header} onDone={error => setPhase(error ? {name: 'error', message: error} : {name: 'done', header: phase.header})} />;
	}

	return (
		<Box flexDirection="column">
			<Success>Committed: {phase.header}</Success>
		</Box>
	);
}

function CommitRunner({header, onDone}: {header: string; onDone: (error?: string) => void}) {
	const [running, setRunning] = useState(true);

	useEffect(() => {
		(async () => {
			const parsed = parseCommitHeader(header);
			if (!parsed) {
				onDone(`Not a valid conventional commit: ${header}`);
				return;
			}

			try {
				await git(['commit', '-m', header]);
				onDone();
			} catch (error) {
				onDone(error instanceof Error ? error.message : String(error));
			}
		})();
	}, [header, onDone]);

	return running ? <Spinner label={`Committing: ${header}`} /> : undefined;
}
