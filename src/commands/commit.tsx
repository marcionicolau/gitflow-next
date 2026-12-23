import React, {useEffect, useState} from 'react';
import {Box, Text} from 'ink';
import {ConfirmInput, Spinner} from '@inkjs/ui';
import zod from 'zod';
import {argument} from 'pastel';
import {commitTypes, commitTypeNames, formatCommitHeader, isConventionalCommit, mineScopes, parseCommitHeader} from '../lib/conventional.js';
import {EditorInput} from '../lib/tui/editorInput.js';
import {Chrome, KeyHints} from '../lib/tui/chrome.js';
import {git, isInsideRepo} from '../lib/git.js';
import {Cancelled, Failure, Hint, Success} from '../lib/ui.js';
import {EscCancel} from '../lib/tui/cancel.js';
import {Interactive} from '../lib/tui/interactive.js';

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
	message: zod.string().optional().describe('Commit message (same as the message argument)'),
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
	| {name: 'cancelled'}
	| {name: 'error'; message: string};

function nextAfterType(draft: Draft): Phase {
	// A scope passed via CLI is respected as-is; otherwise ask (it's skippable).
	if (draft.scope === undefined) {
		return {name: 'scope', draft};
	}

	return draft.message ? {name: 'breaking', draft} : {name: 'message', draft};
}

export default function Commit({args: [positionalMessage], options: opts}: Props) {
	const messageArg = positionalMessage ?? opts.message;
	const [phase, setPhase] = useState<Phase>({name: 'check'});
	const [scopes, setScopes] = useState<string[]>([]);
	const [files, setFiles] = useState<string[]>([]);
	const [typed, setTyped] = useState('');
	const cancel = () => setPhase({name: 'cancelled'});

	useEffect(() => {
		(async () => {
			if (positionalMessage !== undefined && opts.message !== undefined) {
				setPhase({name: 'error', message: 'Pass the message as an argument or with --message, not both.'});
				return;
			}

			if (!(await isInsideRepo())) {
				setPhase({name: 'error', message: 'Not inside a git repository.'});
				return;
			}

			const staged = await git(['diff', '--cached', '--name-only']);
			if (!staged) {
				setPhase({name: 'error', message: 'Nothing staged — git add your changes first.'});
				return;
			}

			setFiles(staged.split('\n'));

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

			setPhase(draft.type ? nextAfterType(draft) : {name: 'type', draft});
		})();
	}, [messageArg, positionalMessage, opts.message, opts.type, opts.scope, opts.breaking]);

	if (phase.name === 'check') {
		return <Spinner label="Checking staged changes…" />;
	}

	if (phase.name === 'error') {
		return <Failure>{phase.message}</Failure>;
	}

	if (phase.name === 'cancelled') {
		return <Cancelled>Commit cancelled — staged changes are untouched.</Cancelled>;
	}

	if (phase.name === 'type') {
		return (
			<Interactive hint="Pass --type and a message.">
				<Box flexDirection="column">
					<Chrome />
					<Staged files={files} />
					<Text bold>Commit type</Text>
					<EditorInput
						key="type"
						placeholder="type to filter"
						suggestions={input => commitTypeNames.filter(t => t.startsWith(input.toLowerCase()))}
						describe={name => commitTypes.find(t => t.type === name)?.description}
						maxVisible={commitTypes.length}
						validate={value =>
							commitTypeNames.includes(value.trim().toLowerCase()) ? undefined : `Unknown type "${value}" — pick one from the list.`
						}
						onCancel={cancel}
						onSubmit={value => setPhase(nextAfterType({...phase.draft, type: value.trim().toLowerCase()}))}
					/>
					<KeyHints>↑/↓ select · tab complete · enter confirm · esc cancel</KeyHints>
				</Box>
			</Interactive>
		);
	}

	if (phase.name === 'scope') {
		return (
			<Interactive hint="Pass --type and a message.">
				<Box flexDirection="column">
					<Chrome />
					<Preview draft={{...phase.draft, scope: typed || undefined}} />
					<Text>Scope <Text dimColor>(optional — enter to skip)</Text></Text>
					<EditorInput
						key="scope"
						placeholder="e.g. auth"
						suggestions={scopes}
						historyKind="commit-scope"
						onChange={setTyped}
						onCancel={cancel}
						onSubmit={value => {
							setTyped('');
							const draft = {...phase.draft, scope: value.trim() || undefined};
							setPhase(draft.message ? {name: 'breaking', draft} : {name: 'message', draft});
						}}
					/>
					<KeyHints>tab complete · ↑/↓ history & suggestions · enter submit · esc close list/cancel</KeyHints>
				</Box>
			</Interactive>
		);
	}

	if (phase.name === 'message') {
		return (
			<Interactive hint="Pass --type and a message.">
				<Box flexDirection="column">
					<Chrome />
					<Preview draft={{...phase.draft, message: typed || undefined}} />
					<Text>
						Message <Text dimColor>(imperative, lowercase, no period — e.g. "add login endpoint")</Text>
					</Text>
					<EditorInput
						key="message"
						historyKind="commit-message"
						onChange={setTyped}
						onCancel={cancel}
						validate={value => (value.trim() ? undefined : 'Message cannot be empty.')}
						onSubmit={value => {
							setTyped('');
							const draft = {...phase.draft, message: value.trim()};
							setPhase(draft.type ? {name: 'breaking', draft} : {name: 'type', draft});
						}}
					/>
					<KeyHints>↑/↓ history · ctrl+w delete word · enter submit · esc cancel</KeyHints>
				</Box>
			</Interactive>
		);
	}

	if (phase.name === 'breaking') {
		return (
			<Interactive hint="Pass --type and a message.">
				<Box flexDirection="column">
					<Chrome />
					<Preview draft={phase.draft} />
					<EscCancel onCancel={cancel} />
					<Box gap={1}>
						<Text>Breaking change?</Text>
						<ConfirmInput
							defaultChoice="cancel"
							onConfirm={() => finish({...phase.draft, breaking: true})}
							onCancel={() => finish(phase.draft)}
						/>
					</Box>
					<Hint>Breaking changes bump the major version on the next release. Esc cancels.</Hint>
				</Box>
			</Interactive>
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

function Staged({files}: {files: string[]}) {
	const shown = files.slice(0, 5);
	return (
		<Box flexDirection="column" marginBottom={1}>
			<Text dimColor>
				{files.length} staged file{files.length === 1 ? '' : 's'}
			</Text>
			{shown.map(file => (
				<Text key={file} color="green" wrap="truncate-middle">  {file}</Text>
			))}
			{files.length > shown.length ? <Text dimColor>  … {files.length - shown.length} more</Text> : undefined}
		</Box>
	);
}

function Preview({draft}: {draft: Draft}) {
	return (
		<Box marginBottom={1}>
			<Text wrap="truncate-end">
				<Text dimColor>preview </Text>
				<Text color="magenta">{formatCommitHeader(draft.type ?? '<type>', draft.message ?? '…', draft.scope, draft.breaking)}</Text>
			</Text>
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
