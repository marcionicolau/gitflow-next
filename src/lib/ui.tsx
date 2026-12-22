import React, {useEffect, useState} from 'react';
import {Box, Text} from 'ink';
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

	return (
		<Box flexDirection="column">
			{steps.map((step, index) => {
				const state = states[index]!;
				return (
					<Box key={step.title} gap={1}>
						{state === 'running' && <Spinner />}
						{state === 'done' && <Text color="green">✔</Text>}
						{state === 'failed' && <Text color="red">✖</Text>}
						{state === 'pending' && <Text dimColor>◌</Text>}
						<Text dimColor={state === 'pending'}>{step.title}</Text>
						{messages[index] ? <Text dimColor>({messages[index]})</Text> : undefined}
					</Box>
				);
			})}
			{error ? (
				<Box marginTop={1}>
					<StatusMessage variant="error">{error}</StatusMessage>
				</Box>
			) : undefined}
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
