# Implementation Plan: agent-switch

## Technical Context

TypeScript CLI (ink + pastel). Commands auto-register from `src/commands/`; nested dirs become command groups (`src/commands/agent/switch.tsx` → `gfn agent switch`). Templates in `src/lib/templates/agents.ts` define per-agent file lists; `src/commands/install/agent.tsx` currently owns `writeAgentFiles`/`mergeManagedFile`/`escapeRegex`.

## Approach

1. Extract file writing/merging helpers from `install/agent.tsx` into `src/lib/agentFiles.ts` (or into `lib/templates/agents.ts`), exported for reuse.
2. Add removal helpers: `removeAgentFiles(root, agent)` — deletes generated non-doc files, strips the managed section from docs (deleting the doc if empty), prunes empty integration dirs (`.devin/skills/gfn-workflow`, `.claude/commands` if empty).
3. New command `src/commands/agent/switch.tsx` following existing phase/TaskRunner patterns: load config → resolve target (arg or picker) → no-op check → confirm removal list → run steps (remove old, write new, save config) → success output.

## Files to Touch

- src/lib/templates/agents.ts (or new src/lib/agentFiles.ts) — shared helpers + removal
- src/commands/install/agent.tsx — use shared helpers
- src/commands/agent/switch.tsx — new command

## Risks

- Deleting user content: mitigated by only stripping the managed section and confirming before removal.
