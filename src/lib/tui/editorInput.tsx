import React, {useState} from 'react';
import {Box, Text, useInput} from 'ink';

// Per-kind session history — survives re-mounts within the process lifetime.
const historyStore = new Map<string, string[]>();

function historyFor(kind?: string): string[] {
	if (!kind) {
		return [];
	}

	return historyStore.get(kind) ?? [];
}

function pushHistory(kind: string | undefined, value: string): void {
	if (!kind || !value) {
		return;
	}

	const list = historyStore.get(kind) ?? [];
	if (list[0] !== value) {
		list.unshift(value);
		if (list.length > 50) {
			list.length = 50;
		}

		historyStore.set(kind, list);
	}
}

export type EditorInputProps = {
	placeholder?: string;
	// Static list or dynamic source — filtered by current input, frequency order preserved.
	suggestions?: string[] | ((input: string) => string[]);
	// History bucket key — inputs sharing a kind share recallable history.
	historyKind?: string;
	defaultValue?: string;
	onSubmit: (value: string) => void;
};

const maxVisibleSuggestions = 6;

export function EditorInput({placeholder, suggestions, historyKind, defaultValue = '', onSubmit}: EditorInputProps) {
	const [value, setValue] = useState(defaultValue);
	const [cursor, setCursor] = useState(defaultValue.length);
	// -1: no highlight (list visible but passive); >= 0: highlighted row, Enter inserts.
	const [highlight, setHighlight] = useState(-1);
	const [dismissed, setDismissed] = useState(false);
	const [historyIndex, setHistoryIndex] = useState(-1);
	const [draft, setDraft] = useState('');

	const source = typeof suggestions === 'function' ? suggestions(value) : (suggestions ?? []);
	const filtered = source.filter(s => s.toLowerCase().includes(value.toLowerCase()) && s !== value);
	const open = !dismissed && filtered.length > 0;
	const visible = filtered.slice(0, maxVisibleSuggestions);
	const inlineTop = filtered[0];

	function apply(next: string, nextCursor?: number) {
		setValue(next);
		setCursor(nextCursor ?? next.length);
		setHighlight(-1);
		setHistoryIndex(-1);
	}

	function submit(v: string) {
		pushHistory(historyKind, v);
		onSubmit(v);
	}

	useInput((input, key) => {
		const history = historyFor(historyKind);

		if (key.escape) {
			if (open) {
				setDismissed(true);
				setHighlight(-1);
			}

			return;
		}

		if (key.return) {
			if (highlight >= 0 && visible[highlight] !== undefined) {
				setDismissed(false);
				apply(visible[highlight]!);
				return;
			}

			submit(value);
			return;
		}

		if (key.upArrow) {
			if (open && filtered.length > 0) {
				setHighlight(h => (h <= 0 ? Math.min(filtered.length, maxVisibleSuggestions) - 1 : h - 1));
				return;
			}

			if (history.length > 0) {
				const next = Math.min(historyIndex + 1, history.length - 1);
				if (historyIndex === -1) {
					setDraft(value);
				}

				setHistoryIndex(next);
				setValue(history[next]!);
				setCursor(history[next]!.length);
			}

			return;
		}

		if (key.downArrow) {
			if (open && filtered.length > 0) {
				setHighlight(h => (h >= Math.min(filtered.length, maxVisibleSuggestions) - 1 ? 0 : h + 1));
				return;
			}

			if (historyIndex >= 0) {
				const next = historyIndex - 1;
				setHistoryIndex(next);
				const v = next === -1 ? draft : history[next]!;
				setValue(v);
				setCursor(v.length);
			}

			return;
		}

		setDismissed(false);

		if ((key.tab || (key.rightArrow && cursor === value.length)) && inlineTop) {
			apply(inlineTop);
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
			<Box>
				<Text color="cyan">❯ </Text>
				{value.length === 0 && placeholder ? (
					<>
						<Text inverse> </Text>
						<Text dimColor>{placeholder}</Text>
					</>
				) : (
					<Text>
						{before}
						<Text inverse>{at}</Text>
						{after}
					</Text>
				)}
				{open && highlight === -1 && inlineTop && inlineTop !== value && inlineTop.startsWith(value) && value.length > 0 ? (
					<Text dimColor>{inlineTop.slice(value.length)}</Text>
				) : undefined}
			</Box>
			{open
				? visible.map((s, i) => (
						<Text key={s} inverse={i === highlight} dimColor={i !== highlight}>
							{'  '}{s}
						</Text>
					))
				: undefined}
		</Box>
	);
}
