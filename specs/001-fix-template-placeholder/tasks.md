# Tasks: fix-template-placeholder

<!-- Ordered, independently verifiable. One commit per task is a good default. -->

- [ ] T1: Replace `PLACEHOLDER-NOOP` in `src/lib/templates/agents.ts` with a mode-aware mainline branch line; typecheck passes.
- [ ] T2: Regenerate `AGENTS.md` and `.devin/skills/gfn-workflow/SKILL.md` via `gfn install agent devin`; verify no placeholder remains and the `main` line is present.
