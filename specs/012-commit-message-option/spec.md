# Specification: commit-message-option

## Overview

The generated agent docs tell agents to run `gfn commit --type feat --message "add login"`, but `gfn commit` only takes the message as a positional argument and rejects `--message` as an unknown option. Add the option so that documentation already generated in other repositories works.

## User Stories

- As an agent following the generated workflow docs, I want `gfn commit --message` to work so that I can commit without prompts.

## Requirements

### Functional

- [x] FR-1: `--message <text>` behaves exactly like the positional message, including full conventional headers without `--type`.
- [x] FR-2: Passing both the positional message and `--message` fails with a clear error and commits nothing.

### Non-functional

- [x] NFR-1: The positional form and the guided prompts are unchanged.

## Acceptance Criteria

- [x] AC-1: Without a terminal, `gfn commit --type feat --scope auth --message "add login"` commits `feat(auth): add login`.
- [x] AC-2: `gfn commit --message "fix(api): handle timeout"` uses the header as-is.
- [x] AC-3: Passing both forms exits with status 1 and creates no commit.
- [x] AC-4: `pnpm typecheck` passes.

## Out of Scope

- Commit bodies and trailers.

## Open Questions

- None.
