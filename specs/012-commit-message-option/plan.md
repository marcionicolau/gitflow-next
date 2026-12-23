# Implementation Plan: commit-message-option

## Approach

Add a `message` option to commit.tsx and resolve it with the positional argument into one value before the existing flow. Reject the call when both are given.

## Files to Touch

- src/commands/commit.tsx
- README.md

## Risks

- None.
