import React, {useEffect, useState} from 'react';
import {Box, Text, useStdout} from 'ink';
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

	useEffect(() => {
		let cancelled = false;

		(async () => {
			for (const [index, step] of steps.entries()) {
				if (cancelled) return;
				setStates(prev => prev.map((s, i) => (i === index ? 'running' : s)));
				try {
					// eslint-disable-next-line no-await-in-loop
					const message = await step.run();
					if (cancelled) return;
					setStates(prev => prev.map((s, i) => (i === index ? 'done' : s)));
					if (message) {
						setMessages(prev => prev.map((m, i) => (i === index ? message : m)));
					}
				} catch (error_) {
					if (cancelled) return;
					setStates(prev => prev.map((s, i) => (i === index ? 'failed' : s)));
					const text = gitErrorMessage(error_);
					setError(text);
					onFinish?.(error_ instanceof Error ? error_ : new Error(text));
					return;
				}
			}

			onFinish?.();
		})();

		return () => {
			cancelled = true;
		};
		// Run once — steps are fixed per invocation.
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []);

	// Windowing: when steps exceed the terminal budget, oldest collapsed steps
	// fold into a summary line — running/failed cards are always kept visible.
	const lineBudget = Math.max(rows - 6, 4);
	let hidden = 0;
	if (steps.length > lineBudget) {
		hidden = steps.length - lineBudget;
	}

	const visibleSteps = steps.map((step, index) => ({step, index})).slice(hidden);

	return (
		<Box flexDirection="column">
			{hidden > 0 ? <Text dimColor>… {hidden} earlier step{hidden === 1 ? '' : 's'} collapsed</Text> : undefined}
			{visibleSteps.map(({step, index}) => {
				const state = states[index]!;
				const detail = messages[index];
				const failedBefore = error !== undefined && state === 'pending';

				if (state === 'running') {
					return (
						<Box key={step.title} borderStyle="round" borderColor="cyan" paddingX={1} gap={1}>
							<Spinner />
							<Text bold>{step.title}</Text>
						</Box>
					);
				}

				if (state === 'failed') {
					return (
						<Box key={step.title} borderStyle="round" borderColor="red" paddingX={1} flexDirection="column">
							<Text bold color="red">✖ {step.title}</Text>
							{error ? <Text color="red">{error}</Text> : undefined}
						</Box>
					);
				}

				// Done and pending steps collapse to a single line.
				return (
					<Box key={step.title} gap={1}>
						{state === 'done' && <Text color="green">✔</Text>}
						{state === 'pending' && <Text dimColor>◌</Text>}
						<Text dimColor={state === 'pending'} strikethrough={failedBefore}>
							{step.title}
						</Text>
						{state === 'done' && detail ? <Text dimColor>({detail})</Text> : undefined}
					</Box>
				);
			})}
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

export function Failure({children}: {children: React.ReactNode}) {
	return (
		<Box marginTop={1}>
			<StatusMessage variant="error">{children}</StatusMessage>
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
