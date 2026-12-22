import {useInput} from 'ink';

// Esc for prompts whose component has no cancel of its own (Select, ConfirmInput…).
export function EscCancel({onCancel}: {onCancel: () => void}) {
	useInput((_input, key) => {
		if (key.escape) {
			onCancel();
		}
	});

	return undefined;
}
