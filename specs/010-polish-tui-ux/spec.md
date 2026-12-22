# Feature Specification: polish-tui-ux

**Feature Branch**: `feature/010-polish-tui-ux`

**Created**: 2026-12-22

**Status**: Draft

**Input**: User description: "using gitflow-next and speckit, improve the tui for the user, based on claude code cli and openclaw cli"

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Guided commit that never throws work away (Priority: P1)

A developer runs `gfn commit`, sees what is staged, picks a type from a described menu, and watches the
commit header take shape. A typo is corrected in place instead of ending the command.

**Independent Test**: Run `gfn commit` with a staged file, enter an unknown type, then finish the commit.

**Acceptance Scenarios**:

1. **Given** staged changes, **When** the type prompt opens, **Then** each type is listed with its description and the staged files are summarized.
2. **Given** the type prompt, **When** an unknown type or an empty message is submitted, **Then** an inline error appears and the prompt stays open.
3. **Given** a chosen type, **When** scope and message are typed, **Then** a live preview shows the resulting header.
4. **Given** a highlighted suggestion, **When** Tab is pressed, **Then** that suggestion is accepted (not the first one).

### User Story 2 - Always a way out (Priority: P1)

**Independent Test**: Press Esc at any gfn prompt.

**Acceptance Scenarios**:

1. **Given** any interactive prompt, **When** Esc is pressed (after closing an open suggestion list), **Then** the command ends with a "cancelled" notice and the repository is unchanged.

### User Story 3 - History that survives between commands (Priority: P2)

**Independent Test**: Commit, then run `gfn commit` again and press Up at the message prompt.

**Acceptance Scenarios**:

1. **Given** an earlier command in this repository, **When** Up is pressed at the same kind of prompt, **Then** the earlier entry is recalled.

### User Story 4 - Know what is happening and what to do next (Priority: P3)

**Independent Test**: Run `gfn` in an initialized repository, then a multi-step command.

**Acceptance Scenarios**:

1. **Given** the dashboard, **When** it renders, **Then** it suggests the next commands for the current branch.
2. **Given** a multi-step flow, **When** steps run, **Then** progress is shown and steps taking a second or longer show their duration.

### Edge Cases

- History file missing, corrupt or unwritable: prompts work without history.
- Terminal narrower than 60 columns: no header or footer, no crash.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Esc MUST cancel every select, confirm and text prompt without changing the repository.
- **FR-002**: Input history MUST persist per repository, per prompt kind, without creating files in the working tree.
- **FR-003**: The line editor MUST support word deletion (Ctrl+W) in addition to existing keys.
- **FR-004**: Tab MUST accept the highlighted suggestion when there is one.
- **FR-005**: The commit type prompt MUST show a described, filterable menu that the arrow keys can navigate.
- **FR-006**: Invalid commit input MUST be reported inline, keeping the prompt open.
- **FR-007**: The commit flow MUST show a staged-files summary and a live header preview.
- **FR-008**: The dashboard MUST suggest next commands based on the current branch.
- **FR-009**: Multi-step flows MUST show progress and durations of slow steps.
- **FR-010**: Passing arguments or options MUST keep commands prompt-free, as before.

## Success Criteria *(mandatory)*

- **SC-001**: A user can leave any prompt with at most two Esc presses.
- **SC-002**: No typing mistake in the commit flow forces a restart.
- **SC-003**: Scripted invocations create the same branches and commits as before.

## Assumptions

- Commands stay one-shot; a persistent shell or slash-command REPL remains out of scope (decided in spec 008).
- "Based on Claude Code and openclaw" means borrowing interaction patterns, not copying their appearance: described menus, Esc to interrupt, persistent history, next-step tips, visible progress.
- No new runtime dependencies.
