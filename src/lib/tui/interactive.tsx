import React from 'react';
import {useStdin} from 'ink';
import {Failure} from '../ui.js';

// Prompts need raw mode. Without a terminal, say what to do instead of crashing.
export function Interactive({hint, children}: {hint: string; children: React.ReactNode}) {
	const {isRawModeSupported} = useStdin();
	return isRawModeSupported ? <>{children}</> : <Failure>This step needs an interactive terminal. {hint}</Failure>;
}
