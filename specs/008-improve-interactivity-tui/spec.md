# Specification: improve-interactivity-tui

## Overview

Upgrade gfn's interactive prompts to the level of polish users know from agentic TUIs like openclaw's TUI and Claude Code — while keeping the exact same one-shot command model and staying on the ink stack. Three capability pillars: (1) a rich input line with history and inline autocomplete, (2) a persistent status header/footer during interactive flows, (3) scrollable task execution output rendered as cards. Non-interactive (agent-scripted) usage must remain completely unchanged.

## User Stories

- As a maintainer running `gfn commit` interactively, I want scope autocomplete drawn from my repo's own commit history so that scopes stay consistent without memorizing them.
- As a user in any interactive flow, I want a persistent header showing repo state (branch, version, in-flight workflow) so that I never lose context mid-prompt.
- As a user running multi-step flows (feature finish, release finish), I want each step rendered as a card with its output visible/collapsible so that I can tell exactly what happened instead of watching lines scroll away.
- As an agent scripting gfn, I want zero change in behavior when arguments/options are passed so that automation never breaks.

## Requirements

### Functional

Input line (FR-1..FR-4):
- [ ] FR-1: A reusable ink text-input component (replacing `@inkjs/ui` `TextInput` usages) supporting: cursor movement/editing, input history (up/down arrows, per-session), and inline autocomplete.
- [ ] FR-2: Autocomplete presents a suggestion list under the input; `Tab`/`Right` accepts the top inline suggestion, `Up`/`Down` navigates the list, `Enter` on a highlighted suggestion inserts it, `Esc` dismisses. Suggestions filter as the user types.
- [ ] FR-3: Autocomplete sources are pluggable per field: commit scope input suggests scopes mined from `git log` (deduped, frequency-ordered); feature/spec name inputs offer kebab-case sanitization of typed input; type input filters the conventional commit types.
- [ ] FR-4: History is per-input-kind (commit messages, feature names, scopes each recall their own previous entries within the session).

Status chrome (FR-5..FR-6):
- [ ] FR-5: Interactive flows render a persistent one-line header: repo name, current branch, version, workflow state (feature/release/hotfix in flight when applicable), and a dirty-tree indicator.
- [ ] FR-6: A footer line shows contextual keybinding hints for the active prompt (e.g. `enter submit · tab complete · esc cancel`).

Task cards (FR-7..FR-9):
- [ ] FR-7: `TaskRunner` steps render as bordered cards: title, state icon (pending/running/done/failed), and the step's result detail inside the card.
- [ ] FR-8: When total output exceeds terminal height, the log region windows (shows the tail) rather than garbling; completed cards collapse to a single line by default, the running/failed card stays expanded.
- [ ] FR-9: Failure cards render the error inside the card in red and keep subsequent steps visibly skipped.

Cross-cutting (FR-10..FR-12):
- [ ] FR-10: All of the above applies to interactive prompts only; passing command arguments/options bypasses prompts exactly as today, byte-for-byte in behavior.
- [ ] FR-11: Flows touched: `gfn commit` (type/scope/message/breaking), `gfn feature start` (name), `gfn spec new` (name), version bump picker contexts get the header/footer chrome, `TaskRunner` consumers (feature finish, release/hotfix start+finish, install agent/speckit, agent switch) get cards.
- [ ] FR-12: Terminal resize does not corrupt rendering; narrow terminals (<60 cols) degrade gracefully to the current plain rendering.

### Non-functional

- [ ] NFR-1: **Stay on ink + React 19** — no new TUI framework (no OpenTUI, blessed, ratatui ports). Custom components are built from ink primitives (`Box`, `Text`, `useInput`, `useStdout`). `@inkjs/ui` may still be used where unchanged behavior is fine (ConfirmInput, Select).
- [ ] NFR-2: No new runtime dependencies unless strictly necessary; implement autocomplete/history in-house.
- [ ] NFR-3: Component API is reusable: input editor, header/footer, and task cards live in `src/lib/ui/` as composable units with no workflow logic inside.
- [ ] NFR-4: Rendering must not flicker — controlled re-renders, no per-keystroke full redraw artifacts beyond ink's diffing.

## Acceptance Criteria

- [ ] AC-1: `gfn commit` interactively: typing in the scope field shows suggestions mined from the repo's own git history; Tab accepts; up/down recalls previous messages.
- [ ] AC-2: During `gfn feature start` (no args), the header shows repo/branch/version/workflow state and updates when the branch is created; footer shows keybinding hints per prompt.
- [ ] AC-3: `gfn feature finish` renders each step as a card; the running step is expanded, completed steps collapse, output is readable end-to-end in a standard 80x24 terminal.
- [ ] AC-4: Scripting parity: `gfn commit --type feat --message "x"` and `gfn feature start foo` (with args) produce identical behavior/output to before this feature — no prompts rendered.
- [ ] AC-5: Narrow terminal (~50 cols) does not crash or scramble output.
- [ ] AC-6: `pnpm typecheck` passes; manual end-to-end verification in a scratch repo for each touched flow.

## Out of Scope

- A persistent full-screen shell/`gfn` bare TUI (explicitly rejected — one-shot commands stay).
- Mouse support, image rendering, hyperlinks.
- Vim/emacs modal editing (dropped from scope).
- Windows-specific terminal workarounds beyond what ink provides.

## Open Questions

- None.
