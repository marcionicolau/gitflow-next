# Feature Specification: fix-tui-known-issues

**Feature Branch**: `feature/011-fix-tui-known-issues`

**Created**: 2026-12-22

**Status**: Draft

**Input**: User description: "start a new feature and fix all known issues"

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Fast typing and pasting work (Priority: P1)

**Independent Test**: Send several keys, including Enter and Backspace, in one burst to a text prompt.

**Acceptance Scenarios**:

1. **Given** a text prompt, **When** keys arrive together, **Then** every key takes effect and no control character enters the value.

### User Story 2 - Scripts never crash (Priority: P1)

**Independent Test**: Run each command with stdin closed.

**Acceptance Scenarios**:

1. **Given** no terminal, **When** a command would prompt, **Then** it prints a clear message and exits non-zero.
2. **Given** no terminal, **When** `gfn feature finish <name> --yes` runs, **Then** the feature is merged and deleted.
3. **Given** piped output, **When** a multi-step command succeeds, **Then** only the final result is printed, as before spec 010.

### User Story 3 - Commit asks for scope consistently (Priority: P2)

**Acceptance Scenarios**:

1. **Given** `gfn commit --type feat` in a terminal, **When** it starts, **Then** it asks for scope before the message.

## Requirements *(mandatory)*

- **FR-001**: The line editor MUST apply every key of a burst; a trailing newline submits, inner newlines and tabs become spaces.
- **FR-002**: Every prompt MUST fail cleanly without a terminal, saying what to do instead.
- **FR-003**: `feature finish` MUST accept a feature name and `--yes`.
- **FR-004**: Failures and cancellations MUST exit non-zero.
- **FR-005**: Step logs MUST only be kept when output is a terminal.
- **FR-006**: `gfn init` text prompts MUST use the shared line editor.

## Success Criteria *(mandatory)*

- **SC-001**: No command ends in a stack trace when run without a terminal.

## Assumptions

- Release and hotfix finish confirmations stay interactive on purpose (spec 009).
