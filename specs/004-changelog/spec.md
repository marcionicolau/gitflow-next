# Specification: changelog

## Overview

Automatically create/update `CHANGELOG.md` from conventional commits when cutting a release or hotfix. The changelog is generated during `gfn release start` / `gfn hotfix start` (on the release/hotfix branch) from commits since the last `v*` tag, in conventional-changelog style, and can be disabled with a CLI option.

## User Stories

- As a maintainer, I want the changelog drafted automatically when I start a release so that I only polish it instead of writing it from scratch.
- As a maintainer, I want to opt out with `--no-changelog` when I manage the file by hand.

## Requirements

### Functional

- [ ] FR-1: `gfn release start` and `gfn hotfix start` update `CHANGELOG.md` on the release/hotfix branch with a new section for the version being prepared, derived from conventional commits since the last `v*` tag.
- [ ] FR-2: Format is conventional-changelog style: `## x.y.z (YYYY-MM-DD)` followed by `### Features` / `### Bug Fixes` / `### Performance Improvements` subsections; entries as `* **scope:** message (hash)` — scope omitted when absent. Breaking commits appear under `### BREAKING CHANGES` instead.
- [ ] FR-3: Non-conventional commits, merge commits, and chore/docs/style/test/build/ci/revert/refactor commits are excluded.
- [ ] FR-4: An existing `CHANGELOG.md` keeps its header/preamble and all previous sections; the new section is inserted after the preamble (newest first). A missing file is created with a `# Changelog` preamble.
- [ ] FR-5: If no qualifying commits exist, no changelog section or commit is produced.
- [ ] FR-6: `--changelog` / `--no-changelog` CLI option on both commands, default on.
- [ ] FR-7: The changelog update is committed on the release/hotfix branch as `docs(changelog): update for <version>` after the version-bump commit.

### Non-functional

- [ ] NFR-1: Generation logic lives in `src/lib/changelog.ts`, shared by both flows via the existing shared `StartFlow`.

## Acceptance Criteria

- [ ] AC-1: In a scratch repo with a `v0.1.0` tag and conventional commits since, `release start --bump minor` produces a CHANGELOG.md with correct sections, entries, scopes and hashes, committed on the release branch.
- [ ] AC-2: Running a second release prepends a new section without disturbing the first.
- [ ] AC-3: `--no-changelog` leaves no CHANGELOG.md and no changelog commit.
- [ ] AC-4: A range with only docs/chore commits produces no changelog entry (FR-5).
- [ ] AC-5: `pnpm typecheck` passes.

## Out of Scope

- Host-aware compare/commit links (GitHub/GitLab URLs).
- A standalone `gfn changelog` command.
- Changelog enforcement at `release finish`.

## Open Questions

- None.
