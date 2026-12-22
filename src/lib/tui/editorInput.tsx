import React, {useState} from 'react';
import {Box, Text, useInput} from 'ink';
import {historyFor, pushHistory} from './history.js';

export type EditorInputProps = {
	placeholder?: string;
	// Static list or dynamic source — filtered by current input, frequency order preserved.
	suggestions?: string[] | ((input: string) => string[]);
	// History bucket key — inputs sharing a kind share recallable history.
	historyKind?: string;
	defaultValue?: string;
	// Secondary text shown next to each suggestion.
	describe?: (suggestion: string) => string | undefined;
	// Return an error message to keep the prompt open.
	validate?: (value: string) => string | undefined;
	// Called on every edit, for live previews.
	onChange?: (value: string) => void;
	onCancel?: () => void;
	maxVisible?: number;
	onSubmit: (value: string) => void;
};

export function EditorInput({placeholder, suggestions, historyKind, defaultValue = '', describe, validate, onChange, onCancel, maxVisible = 6, onSubmit}: EditorInputProps) {
	const [value, setValue] = useState(defaultValue);
	const [cursor, setCursor] = useState(defaultValue.length);
	// -1: no highlight (list visible but passive); >= 0: highlighted row, Enter inserts.
	const [highlight, setHighlight] = useState(-1);
	const [dismissed, setDismissed] = useState(false);
	const [historyIndex, setHistoryIndex] = useState(-1);
	const [draft, setDraft] = useState('');
	const [error, setError] = useState<string>();

	const source = typeof suggestions === 'function' ? suggestions(value) : (suggestions ?? []);
	const filtered = source.filter(s => s.toLowerCase().includes(value.toLowerCase()) && s !== value);
	const open = !dismissed && filtered.length > 0;
	// Scroll the window so the highlighted row stays on screen.
	const offset = Math.max(0, highlight - maxVisible + 1);
	const visible = filtered.slice(offset, offset + maxVisible);
	const inlineTop = filtered[0];

	function change(next: string) {
		setValue(next);
		setError(undefined);
		onChange?.(next);
	}

	function apply(next: string, nextCursor?: number) {
		change(next);
		setCursor(nextCursor ?? next.length);
		setHighlight(-1);
		setHistoryIndex(-1);
	}

	function submit(v: string) {
		const problem = validate?.(v);
		if (problem) {
			setError(problem);
			return;
		}

		pushHistory(historyKind, v);
		onSubmit(v);
	}

	useInput((input, key) => {
		const history = historyFor(historyKind);

		if (key.escape) {
			if (open) {
				setDismissed(true);
				setHighlight(-1);
			} else {
				onCancel?.();
			}

			return;
		}

		if (key.return) {
			// In a described menu, Enter on a partial word takes the top match.
			const picked = open ? (filtered[highlight] ?? (describe && value ? filtered[0] : undefined)) : undefined;
			if (picked !== undefined) {
				setDismissed(true);
				apply(picked);
				// A described menu picks in one step; plain autocomplete only inserts.
				if (describe) {
					submit(picked);
				}

				return;
			}

			submit(value);
			return;
		}

		if (key.upArrow || key.downArrow) {
			const step = key.upArrow ? -1 : 1;
			// An untouched empty prompt recalls history first; otherwise arrows walk the list.
			const recall = historyIndex >= 0 || (key.upArrow && value === '' && highlight === -1 && history.length > 0);
			if (open && !recall) {
				setHighlight(h => (h === -1 && step === -1 ? filtered.length - 1 : (h + step + filtered.length) % filtered.length));
				return;
			}

			const next = Math.max(-1, Math.min(historyIndex - step, history.length - 1));
			if (next === historyIndex) {
				return;
			}

			if (historyIndex === -1) {
				setDraft(value);
			}

			const recalled = next === -1 ? draft : history[next]!;
			setHistoryIndex(next);
			change(recalled);
			setCursor(recalled.length);
			setDismissed(true);
			return;
		}

		setDismissed(false);

		if ((key.tab || (key.rightArrow && cursor === value.length)) && open) {
			apply(filtered[highlight] ?? inlineTop!);
			return;
		}

		if (key.leftArrow) {
			setCursor(c => Math.max(0, c - 1));
			return;
		}

		if (key.rightArrow) {
			setCursor(c => Math.min(value.length, c + 1));
			return;
		}

		if (key.backspace || key.delete) {
			if (cursor > 0) {
				apply(value.slice(0, cursor - 1) + value.slice(cursor), cursor - 1);
			}

			return;
		}

		if (key.ctrl && (input === 'a' || input === 'e')) {
			setCursor(input === 'a' ? 0 : value.length);
			return;
		}

		if (key.ctrl && input === 'w') {
			const head = value.slice(0, cursor).replace(/\S+\s*$/, '');
			apply(head + value.slice(cursor), head.length);
			return;
		}

		if (key.ctrl && input === 'u') {
			apply('', 0);
			return;
		}

		if (key.ctrl && input === 'k') {
			apply(value.slice(0, cursor), cursor);
			return;
		}

		if (!key.ctrl && !key.meta && input) {
			apply(value.slice(0, cursor) + input + value.slice(cursor), cursor + input.length);
		}
	});

	// Render the input line with an inverse-video cursor.
	const before = value.slice(0, cursor);
	const at = value[cursor] ?? ' ';
	const after = value.slice(cursor + 1);

	return (
		<Box flexDirection="column">
			<Box borderStyle="round" borderColor={error ? 'red' : 'gray'} paddingX={1}>
				<Text color="cyan">❯ </Text>
				{value.length === 0 && placeholder ? (
					<Text>
						<Text inverse> </Text>
						<Text dimColor>{placeholder}</Text>
					</Text>
				) : (
					<Text>
						{before}
						<Text inverse>{at}</Text>
						{after}
						{open && highlight === -1 && value.length > 0 && cursor === value.length && inlineTop?.startsWith(value) ? (
							<Text dimColor>{inlineTop.slice(value.length)}</Text>
						) : undefined}
					</Text>
				)}
			</Box>
			{error ? <Text color="red">  ✖ {error}</Text> : undefined}
			{open
				? visible.map((s, i) => {
						const active = i + offset === highlight;
						return (
							<Text key={s} wrap="truncate">
								<Text color={active ? 'cyan' : undefined} bold={active}>
									{active ? '❯ ' : '  '}
									{describe ? s.padEnd(10) : s}
								</Text>
								{describe ? <Text dimColor={!active}> {describe(s)}</Text> : undefined}
							</Text>
						);
					})
				: undefined}
			{open && filtered.length > offset + maxVisible ? <Text dimColor>  ↓ {filtered.length - offset - maxVisible} more</Text> : undefined}
		</Box>
	);
}
