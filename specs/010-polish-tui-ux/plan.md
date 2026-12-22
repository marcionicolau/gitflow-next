# Implementation Plan: polish-tui-ux

## Technical Context

TypeScript, ink 8, React 19, pastel. No test runner; verification is `pnpm typecheck` plus driving the built CLI in tmux against a scratch repository.

## Approach

- `src/lib/tui/history.ts`: JSON history in `<git-common-dir>/gfn/history.json`; all I/O errors ignored.
- `src/lib/tui/editorInput.tsx`: bordered input, Ctrl+W, Tab on highlight, optional `describe`, `validate` and `onCancel`.
- `src/lib/tui/cancel.tsx`: `<EscCancel onCancel>` mounted next to `Select`/`ConfirmInput`/`MultiSelect`/`TextInput`.
- `src/commands/commit.tsx`: staged summary, header preview, inline validation.
- `src/lib/ui.tsx`: `n/total` progress and slow-step durations.
- `src/lib/dashboard.tsx`: next-step tips.

## Risks

- Esc during a running git step is not offered: interrupting a merge halfway is unsafe.
