# Specification: agent-switch

## Overview

Add a `gfn agent switch <agent>` command that cleanly replaces the currently enabled agent integration with another one. Today `gfn install agent` is purely additive: switching from devin to claude (or back) leaves the previous agent's files behind. The switch command removes the old agent's generated files, installs the new agent's files, and updates `.gfnrc.json`.

## User Stories

- As a repository maintainer, I want to switch my agent integration (e.g. devin → claude) with one command so that stale files from the previous integration do not linger in the repo.

## Requirements

### Functional

- [ ] FR-1: `gfn agent switch <claude|devin>` removes the files of every currently enabled agent except the target, installs the target agent's files, and sets `.gfnrc.json` `agents` to exactly `[target]`.
- [ ] FR-2: Removal covers generated skill/command files (`.devin/skills/gfn-workflow/`, `.claude/commands/gfn-*.md`) and the managed `<!-- gfn:start/end -->` section in `AGENTS.md`/`CLAUDE.md`; user-authored content outside the managed section is preserved. If the doc becomes empty after removal, the file is deleted. Empty parent directories created by the integration are cleaned up.
- [ ] FR-3: The command always (re)writes the target agent's files — switching to the already-enabled agent refreshes/repairs its setup rather than being a no-op.
- [ ] FR-4: When the agent argument is omitted, an interactive picker offers claude/devin.
- [ ] FR-5: The command shows what will be removed and asks for confirmation before deleting anything.
- [ ] FR-6: spec-kit linking is initialized or updated as part of the switch: generated docs include the spec-kit interop section when `.specify/` is present, and `.specify/extensions/git/git-config.yml` is written/patched (branch_prefix → feature, commit_style → conventional) using the same logic as `gfn install speckit`.

### Non-functional

- [ ] NFR-1: Shared file-writing/merging logic is reused between `install agent` and `agent switch` (no duplicated implementations).

## Acceptance Criteria

- [ ] AC-1: After `gfn install agent devin` then `gfn agent switch claude`: `.devin/` is gone, `AGENTS.md` has no gfn section (or is deleted if it had no other content), `CLAUDE.md` + `.claude/commands/` exist, `.gfnrc.json` agents = `["claude"]`.
- [ ] AC-2: User content added to `AGENTS.md` outside the managed section survives a switch away from devin.
- [ ] AC-3: `gfn agent switch devin` when devin is already enabled rewrites/refreshes the devin files without removing anything.
- [ ] AC-5: In a repo with `.specify/`, switched docs contain the spec-kit interop section and `.specify/extensions/git/git-config.yml` has branch_prefix feature and commit_style conventional.
- [ ] AC-4: `pnpm typecheck` passes.

## Out of Scope

- Stripping agent files from the main branch during release/hotfix finish (dropped — no main restriction).
- Supporting multiple simultaneously enabled agents in the switch target.
- Uninstalling all agents (no `gfn agent remove`).
- Bootstrapping spec-kit itself when `.specify/` is absent (that remains `gfn install speckit`'s pre-seed behavior; switch only patches when `.specify/` exists).

## Open Questions

- None.
