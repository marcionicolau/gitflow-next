# Implementation Plan: changelog

## Technical Context

`StartFlow` (src/lib/startFlow.tsx) is shared by release/hotfix start; commands pass `kind` and parsed options. Commit parsing helpers exist in src/lib/conventional.ts; `commitsSinceLastTag` returns subjects only — hashes need a variant.

## Approach

1. New `src/lib/changelog.ts`: `commitsSinceLastTagDetailed()` (hash+subject via git log with unit-separator format), `renderChangelogSection(version, date, commits)`, `updateChangelog(root, version)` (insert-after-preamble logic). Pure string functions kept testable.
2. Extend `StartFlow` with a `changelog?: boolean` prop; when true add steps after the version-bump commit: write/update CHANGELOG.md, commit it. Skip silently when no qualifying commits (step reports "no qualifying commits").
3. Add `--changelog` boolean option (default true) to release/start.tsx and hotfix/start.tsx, threaded into StartFlow.

## Files to Touch

- src/lib/changelog.ts (new)
- src/lib/startFlow.tsx
- src/commands/release/start.tsx
- src/commands/hotfix/start.tsx

## Risks

- Boolean negation flags in pastel's arg parser — verify `--no-changelog` actually parses in T3.
