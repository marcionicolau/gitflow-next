import React, {useEffect, useState} from 'react';
import {Box, Text, useStdout} from 'ink';
import path from 'node:path';
import {currentBranch, isWorkingTreeClean, listBranches, repoRoot} from '../git.js';
import {loadConfig} from '../config.js';

export type ChromeState = {
	repo: string;
	branch: string;
	version?: string;
	workflow?: string;
	dirty: boolean;
};

// Repo state for the header — works in any git repo, enriched when gfn-initialized.
export async function gatherChromeState(): Promise<ChromeState | undefined> {
	try {
		const [root, branch, clean] = await Promise.all([repoRoot(), currentBranch(), isWorkingTreeClean()]);
		const state: ChromeState = {repo: path.basename(root), branch, dirty: !clean};

		const config = await loadConfig();
		if (config) {
			state.version = config.version;
			const branches = await listBranches();
			const inFlight = branches.find(b => b.startsWith(config.prefixes.release) || b.startsWith(config.prefixes.hotfix));
			const feature = branches.find(b => b.startsWith(config.prefixes.feature));
			if (inFlight) {
				state.workflow = inFlight;
			} else if (!branch.startsWith(config.prefixes.feature) && feature) {
				state.workflow = feature;
			}
		}

		return state;
	} catch {
		return undefined;
	}
}

const minWidth = 60;

function useNarrow(): boolean {
	const {stdout} = useStdout();
	return (stdout ? (stdout as unknown as {columns?: number}).columns ?? 80 : 80) < minWidth;
}

export function Chrome() {
	const narrow = useNarrow();
	const [state, setState] = useState<ChromeState>();

	useEffect(() => {
		gatherChromeState().then(setState);
	}, []);

	if (narrow || !state) {
		return undefined;
	}

	const truncate = (input: string, max: number) => (input.length > max ? input.slice(0, max - 1) + '…' : input);

	return (
		<Box marginBottom={1}>
			<Text dimColor wrap="truncate">{truncate(state.repo, 20)} </Text>
			<Text color="cyan" wrap="truncate">{truncate(state.branch, 28)}</Text>
			{state.version ? <Text dimColor> v{state.version}</Text> : undefined}
			{state.workflow ? <Text color="yellow" wrap="truncate"> ⚑{truncate(state.workflow, 24)}</Text> : undefined}
			{state.dirty ? <Text color="yellow"> ✎</Text> : undefined}
		</Box>
	);
}

export function KeyHints({children}: {children: React.ReactNode}) {
	const narrow = useNarrow();
	if (narrow) {
		return undefined;
	}

	return (
		<Box marginTop={1}>
			<Text dimColor>{children}</Text>
		</Box>
	);
}
