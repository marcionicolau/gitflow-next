# Specification: fix-template-placeholder

## Overview

The generated agent integration files (`AGENTS.md`, `CLAUDE.md`, `.devin/skills/gfn-workflow/SKILL.md`) contain a literal `PLACEHOLDER-NOOP` line under the `### Branches` heading because the workflow template in `src/lib/templates/agents.ts` was never finished. The placeholder must be replaced with a real description of the mainline branch.

## User Stories

- As a repository maintainer, I want the generated agent docs to describe the `main` branch role so that agents understand the full branching model.

## Requirements

### Functional

- [x] FR-1: In git-flow mode, the Branches section lists the mainline branch (e.g. `main`) with its role: production branch, releases/hotfixes merge into it, version tags are cut there.
- [x] FR-2: In single-branch mode, no duplicate mainline line is emitted (the existing dev line already covers it).
- [x] FR-3: The literal string `PLACEHOLDER-NOOP` no longer appears anywhere in generated output.

### Non-functional

- [x] NFR-1: No change to template structure beyond the Branches list; generated files for this repo are regenerated in the same commit series.

## Acceptance Criteria

- [x] AC-1: `grep -r PLACEHOLDER-NOOP src/` returns nothing.
- [x] AC-2: Regenerated `AGENTS.md` and `.devin/skills/gfn-workflow/SKILL.md` show a `- \`main\` — ...` line under Branches and no placeholder.
- [x] AC-3: `pnpm build` / `pnpm typecheck` passes.

## Out of Scope

- Changing any other template content or wording.

## Open Questions

- None.
