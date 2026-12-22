# Implementation Plan: improve-interactivity-tui

## Technical Context

ink 8 + React 19 + pastel 4. Existing interactive surfaces: `@inkjs/ui` TextInput (feature start, spec new, commit), ConfirmInput, Select/MultiSelect, Spinner, and the in-house `TaskRunner` in src/lib/ui.tsx. Non-interactive parity is a hard constraint — args/options bypass prompts today and must keep doing so byte-for-byte.

## Approach

Three composable primitives in `src/lib/ui/`, then adoption flow by flow:

1. **`EditorInput`** (src/lib/ui/editorInput.tsx) — ink text input built on `useInput`: cursor editing, per-kind session history ring buffer, autocomplete dropdown driven by a `suggestions: string[] | (input) => string[]` prop. Handles accept/highlight/dismiss keys per FR-2.
2. **`FlowChrome`** (src/lib/ui/chrome.tsx) — `<Header>` (repo, branch, version, workflow state, dirty flag — computed once per flow mount, refreshed on demand) and `<Footer>` (keybinding hints prop). Width-aware: below 60 cols renders nothing.
3. **Task cards** — rework `TaskRunner` in src/lib/ui.tsx: each step a bordered `Box` card; completed collapse to one line, running/failed expanded with detail; windowing via slicing to stdout rows.

Adoption order: commit.tsx (richest autocomplete win) → feature start / spec new → chrome across flows → TaskRunner card rework (touches all finish flows).

## Files to Touch

- src/lib/ui.tsx (TaskRunner rework)
- src/lib/ui/editorInput.tsx (new)
- src/lib/ui/chrome.tsx (new)
- src/lib/git.ts (scope mining helper: parse scopes from git log)
- src/commands/commit.tsx, feature/start.tsx, spec/new.tsx (adopt editor input)
- finish flows: chrome adoption only

## Risks

- ink `useInput` raw-mode conflicts when nesting custom input inside Select/ConfirmInput flows — mitigate by rendering one active input at a time (phase machine already does this).
- Card windowing vs ink's static output: large output must not overflow terminal height — mitigate by capping rendered lines and testing at 80x24.
