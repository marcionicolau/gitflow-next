export function specTemplate(name: string): string {
	return `# Specification: ${name}

## Overview

<!-- One paragraph: what is being built and why. Written for both humans and AI agents. -->

## User Stories

- As a <role>, I want <capability> so that <outcome>.

## Requirements

### Functional

- [ ] FR-1:

### Non-functional

- [ ] NFR-1:

## Acceptance Criteria

- [ ] AC-1:

## Out of Scope

-

## Open Questions

-
`;
}

export function planTemplate(name: string): string {
	return `# Implementation Plan: ${name}

## Technical Context

<!-- Stack, constraints, dependencies the agent must respect. -->

## Approach

<!-- High-level design. Keep it short — details belong in code. -->

## Files to Touch

-

## Risks

-
`;
}

export function tasksTemplate(name: string): string {
	return `# Tasks: ${name}

<!-- Ordered, independently verifiable. One commit per task is a good default. -->

- [ ] T1:
- [ ] T2:
- [ ] T3:
`;
}

export function specsReadme(): string {
	return `# Specs

Spec-driven development workspace. Each numbered directory holds one feature spec:

\`\`\`
specs/
  001-user-auth/
    spec.md    — what and why (requirements, acceptance criteria)
    plan.md    — how (technical approach)
    tasks.md   — ordered, verifiable task list
\`\`\`

Create a new spec with \`gflow spec new <name>\`, or automatically when running
\`gflow feature start <name>\`.

Workflow: **spec → plan → tasks → implement on a feature branch → finish**.
`;
}
