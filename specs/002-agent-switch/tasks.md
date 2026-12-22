# Tasks: agent-switch

<!-- Ordered, independently verifiable. One commit per task is a good default. -->

- [x] T1: Extract shared agent-file helpers (write/merge) into lib and add removal helpers; refactor `install agent` to use them; typecheck passes.
- [x] T2: Implement `gfn agent switch` command (arg or picker, confirm, remove others + write/update target + speckit linking + save config); typecheck passes.
- [x] T3: Manual end-to-end verification in a scratch repo or this repo: install devin → switch claude → verify AC-1/AC-2/AC-3.
