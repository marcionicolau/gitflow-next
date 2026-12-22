# Specification: scriptable-feature-start

## Overview

`gfn feature start <name>` always asks interactively whether to scaffold a spec — even when the name is passed as an argument — which makes the command unusable for agents and scripts running without a tty (ink crashes on raw mode). Add a `--spec/--no-spec` option so the command is fully scriptable end-to-end.

## User Stories

- As an agent scripting gfn, I want `gfn feature start foo --spec` to run with zero prompts so that I can create feature branches non-interactively.

## Requirements

### Functional

- [ ] FR-1: `--no-spec` skips scaffolding and the confirmation prompt; scaffolding is the default otherwise.
- [ ] FR-2: Scaffolding defaults to yes: `feature start <name>` no longer prompts at all (one less prompt in the common path); `--no-spec` opts out everywhere. The interactive confirmation remains only in the no-arg flow (name typed interactively) unless `--no-spec` was passed. (Amended: pastel/commander cannot represent tri-state booleans — `--no-x` negation requires default true.)
- [ ] FR-3: `gfn feature start foo --spec` in a non-tty context completes end-to-end with no raw-mode crash and no prompt rendered.

### Non-functional

- [ ] NFR-1: Interactive UX (chrome, hints) unchanged.

## Acceptance Criteria

- [ ] AC-1: In a scratch repo without tty, `feature start x --spec` creates branch + spec scaffold + scaffold commit; `--no-spec` creates branch only.
- [ ] AC-2: Interactive run without flags still prompts.
- [ ] AC-3: `pnpm typecheck` passes.

## Out of Scope

- Making other commands non-interactive (release/hotfix finish confirmations are deliberate safety gates).

## Open Questions

- None.
