# Implementation Plan: scriptable-feature-start

## Approach

Add `options` export (`spec: zod.boolean().optional()`) to feature/start.tsx; in the load effect, when spec flag is defined, jump straight to run phase instead of the spec confirmation.

## Files to Touch

- src/commands/feature/start.tsx

## Risks

- None.
