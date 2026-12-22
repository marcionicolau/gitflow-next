import React, {useRef, useState} from 'react';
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

type Line = {
	value: string;
	cursor: number;
	// -1: no highlight (list visible but passive); >= 0: highlighted row, Enter inserts.
	highlight: number;
	dismissed: boolean;
	historyIndex: number;
	draft: string;
	error?: string;
};

export function EditorInput({placeholder, suggestions, historyKind, defaultValue = '', describe, validate, onChange, onCancel, maxVisible = 6, onSubmit}: EditorInputProps) {
	// Keys that arrive together are handled before React re-renders, so handlers
	// read and write this ref; the state copy only drives rendering.
	const line = useRef<Line>({value: defaultValue, cursor: defaultValue.length, highlight: -1, dismissed: false, historyIndex: -1, draft: ''});
	const submitted = useRef(false);
	const [view, setView] = useState(line.current);
	const {value, cursor, highlight, error} = view;

	function matches(current: Line) {
		const source = typeof suggestions === 'function' ? suggestions(current.value) : (suggestions ?? []);
		return source.filter(s => s.toLowerCase().includes(current.value.toLowerCase()) && s !== current.value);
	}

	const filtered = matches(view);
	const open = !view.dismissed && filtered.length > 0;
	// Scroll the window so the highlighted row stays on screen.
	const offset = Math.max(0, highlight - maxVisible + 1);
	const visible = filtered.slice(offset, offset + maxVisible);
	const inlineTop = filtered[0];

	function update(patch: Partial<Line>) {
		const previous = line.current.value;
		line.current = {...line.current, ...patch};
		setView(line.current);
		if (line.current.value !== previous) {
			onChange?.(line.current.value);
		}
	}

	function apply(next: string, nextCursor = next.length) {
		update({value: next, cursor: nextCursor, highlight: -1, historyIndex: -1, error: undefined});
	}

	function insert(text: string) {
		const {value, cursor} = line.current;
		apply(value.slice(0, cursor) + text + value.slice(cursor), cursor + text.length);
	}

	function submit(v: string) {
		const problem = validate?.(v);
		if (problem) {
			update({error: problem});
			return;
		}

		submitted.current = true;
		pushHistory(historyKind, v);
		onSubmit(v);
	}

	// Enter: pick the highlighted suggestion, otherwise submit what is typed.
	function confirm() {
		const current = line.current;
		const found = matches(current);
		// In a described menu, Enter on a partial word takes the top match.
		const picked = current.dismissed ? undefined : (found[current.highlight] ?? (describe && current.value ? found[0] : undefined));
		if (picked === undefined) {
			submit(current.value);
			return;
		}

		update({dismissed: true});
		apply(picked);
		// A described menu picks in one step; plain autocomplete only inserts.
		if (describe) {
			submit(picked);
		}
	}

	useInput((input, key) => {
		if (submitted.current) {
			return;
		}

		const current = line.current;
		const {value, cursor} = current;
		const found = matches(current);
		const listOpen = !current.dismissed && found.length > 0;
		const history = historyFor(historyKind);

		if (key.escape) {
			if (listOpen) {
				update({dismissed: true, highlight: -1});
			} else {
				onCancel?.();
			}

			return;
		}

		if (key.return) {
			confirm();
			return;
		}

		if (key.upArrow || key.downArrow) {
			const step = key.upArrow ? -1 : 1;
			const {highlight, historyIndex} = current;
			// An untouched empty prompt recalls history first; otherwise arrows walk the list.
			const recall = historyIndex >= 0 || (key.upArrow && value === '' && highlight === -1 && history.length > 0);
			if (listOpen && !recall) {
				update({highlight: highlight === -1 && step === -1 ? found.length - 1 : (highlight + step + found.length) % found.length});
				return;
			}

			const next = Math.max(-1, Math.min(historyIndex - step, history.length - 1));
			if (next !== historyIndex) {
				const draft = historyIndex === -1 ? value : current.draft;
				const recalled = next === -1 ? draft : history[next]!;
				update({draft, historyIndex: next, value: recalled, cursor: recalled.length, dismissed: true, error: undefined});
			}

			return;
		}

		update({dismissed: false});

		if ((key.tab || (key.rightArrow && cursor === value.length)) && found.length > 0 && !current.dismissed) {
			apply(found[current.highlight] ?? found[0]!);
		} else if (key.leftArrow) {
			update({cursor: Math.max(0, cursor - 1)});
		} else if (key.rightArrow) {
			update({cursor: Math.min(value.length, cursor + 1)});
		} else if (key.backspace || key.delete) {
			if (cursor > 0) {
				apply(value.slice(0, cursor - 1) + value.slice(cursor), cursor - 1);
			}
		} else if (key.ctrl && (input === 'a' || input === 'e')) {
			update({cursor: input === 'a' ? 0 : value.length});
		} else if (key.ctrl && input === 'w') {
			const head = value.slice(0, cursor).replace(/\S+\s*$/, '');
			apply(head + value.slice(cursor), head.length);
		} else if (key.ctrl && input === 'u') {
			apply('', 0);
		} else if (key.ctrl && input === 'k') {
			apply(value.slice(0, cursor), cursor);
		} else if (!key.ctrl && !key.meta && !key.tab && input) {
			// A paste or a burst arrives as one string, possibly ending in Enter.
			const enter = /[\r\n]+$/.test(input);
			const text = input.replace(/[\r\n]+$/, '').replace(/[\u0000-\u001f\u007f]+/g, ' ');
			if (text) {
				insert(text);
			}

			if (enter) {
				confirm();
			}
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
