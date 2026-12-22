import React, {useEffect, useState} from 'react';
import {Box, Static, Text, useStdout} from 'ink';
import {Spinner, StatusMessage} from '@inkjs/ui';
import {gitErrorMessage} from './git.js';

export type Step = {
	title: string;
	run: () => Promise<string | void>;
};

type StepState = 'pending' | 'running' | 'done' | 'failed';

export function TaskRunner({
	steps,
	onFinish,
}: {
	steps: Step[];
	onFinish?: (error?: Error) => void;
}) {
	const {stdout} = useStdout();
	const rows = stdout ? ((stdout as unknown as {rows?: number}).rows ?? 24) : 24;
	const [states, setStates] = useState<StepState[]>(() => steps.map(() => 'pending'));
	const [messages, setMessages] = useState<string[]>(() => steps.map(() => ''));
	const [error, setError] = useState<string>();
	const [durations, setDurations] = useState<number[]>([]);
	const [outcome, setOutcome] = useState<{error?: Error}>();

	// Report only after the last step has been committed to the scrollback —
	// parents unmount the runner as soon as they hear it finished.
	useEffect(() => {
		if (outcome) {
			onFinish?.(outcome.error);
		}
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [outcome]);

	useEffect(() => {
		let cancelled = false;

		(async () => {
			for (const [index, step] of steps.entries()) {
				if (cancelled) return;
				setStates(prev => prev.map((s, i) => (i === index ? 'running' : s)));
				const startedAt = Date.now();
				try {
					// eslint-disable-next-line no-await-in-loop
					const message = await step.run();
					if (cancelled) return;
					const elapsed = Date.now() - startedAt;
					setDurations(prev => Object.assign([...prev], {[index]: elapsed}));
					if (message) {
						setMessages(prev => prev.map((m, i) => (i === index ? message : m)));
					}

					setStates(prev => prev.map((s, i) => (i === index ? 'done' : s)));
				} catch (error_) {
					if (cancelled) return;
					setStates(prev => prev.map((s, i) => (i === index ? 'failed' : s)));
					const text = gitErrorMessage(error_);
					setError(text);
					setOutcome({error: error_ instanceof Error ? error_ : new Error(text)});
					return;
				}
			}

			setOutcome({});
		})();

		return () => {
			cancelled = true;
		};
		// Run once — steps are fixed per invocation.
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []);

	// Finished steps go to <Static>: they stay readable in the scrollback after
	// the flow ends. The live region holds only what is running or still pending.
	const indexed = steps.map((step, index) => ({step, index}));
	const finished = indexed.filter(({index}) => states[index] === 'done' || states[index] === 'failed');
	const remaining = indexed.slice(finished.length);
	const shown = remaining.slice(0, Math.max(rows - 6, 4));
	const later = remaining.length - shown.length;

	return (
		<Box flexDirection="column">
			{/* Piped output keeps just the final result. */}
			<Static items={(stdout as unknown as {isTTY?: boolean} | undefined)?.isTTY ? finished : []}>
				{({step, index}) => {
					const failed = states[index] === 'failed';
					const elapsed = durations[index] ?? 0;
					return (
						<Box key={step.title} gap={1}>
							<Text color={failed ? 'red' : 'green'}>{failed ? '✖' : '✔'}</Text>
							<Text color={failed ? 'red' : undefined}>{step.title}</Text>
							{messages[index] ? <Text dimColor>({messages[index]})</Text> : undefined}
							{elapsed >= 1000 ? <Text dimColor>{(elapsed / 1000).toFixed(1)}s</Text> : undefined}
						</Box>
					);
				}}
			</Static>
			{error
				? undefined
				: shown.map(({step, index}) =>
						states[index] === 'running' ? (
							<Box key={step.title} borderStyle="round" borderColor="cyan" paddingX={1} gap={1}>
								<Spinner />
								<Text bold>{step.title}</Text>
								<Text dimColor>
									{index + 1}/{steps.length}
								</Text>
							</Box>
						) : (
							<Box key={step.title} gap={1}>
								<Text dimColor>◌</Text>
								<Text dimColor>{step.title}</Text>
							</Box>
						),
					)}
			{!error && later > 0 ? <Text dimColor>… {later} more</Text> : undefined}
		</Box>
	);
}

export function Success({children}: {children: React.ReactNode}) {
	return (
		<Box marginTop={1}>
			<StatusMessage variant="success">{children}</StatusMessage>
		</Box>
	);
}

// Scripts and agents rely on the exit status.
function useFailedExit() {
	useEffect(() => {
		process.exitCode = 1;
	}, []);
}

export function Failure({children}: {children: React.ReactNode}) {
	useFailedExit();
	return (
		<Box marginTop={1}>
			<StatusMessage variant="error">{children}</StatusMessage>
		</Box>
	);
}

export function Cancelled({children}: {children: React.ReactNode}) {
	useFailedExit();
	return (
		<Box marginTop={1}>
			<Text color="yellow">⊘ {children}</Text>
		</Box>
	);
}

export function Hint({children}: {children: React.ReactNode}) {
	return (
		<Box marginTop={1}>
			<Text dimColor>{children}</Text>
		</Box>
	);
}
