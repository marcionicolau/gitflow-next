# Implementation Plan: fix-template-placeholder

## Technical Context

TypeScript CLI built with ink/pastel; templates live in `src/lib/templates/agents.ts`; generated output written by `src/commands/install/agent.tsx`.

## Approach

Replace the literal `PLACEHOLDER-NOOP` line in `workflowReference()` with a mode-aware mainline branch line: in git-flow mode emit a `- \`main\` — ...` line; in single-branch mode emit nothing (main is already described). Then regenerate this repo's agent files with `gfn install agent devin` and verify.

## Files to Touch

- src/lib/templates/agents.ts
- AGENTS.md (regenerated)
- .devin/skills/gfn-workflow/SKILL.md (regenerated)

## Risks

- None significant; template string change only.
