import type {Gf2Config} from '../config.js';

export const gflowSectionStart = '<!-- gflow:start -->';
export const gflowSectionEnd = '<!-- gflow:end -->';

function workflowReference(config: Gf2Config): string {
	const devLine =
		config.mode === 'git-flow'
			? `- \`${config.branches.dev}\` — integration branch; features branch off it and merge back into it`
			: '- Features branch off the trunk and merge straight back into it';

	return `## Branching workflow (git-flow-v2)

This repository uses **gflow** (${config.mode} mode) with semantic versioning and spec-driven development. Use the \`gflow\` CLI instead of raw \`git branch\`/\`git merge\` for workflow operations.

### Branches

- \`${config.branches.trunk}\` — the trunk. Always releasable. Releases are tagged here as \`vX.Y.Z\`
${devLine}
- \`${config.prefixes.feature}<name>\` — feature branches, one per spec
- \`${config.prefixes.release}<x.y.z>\` — release preparation branches
- \`${config.prefixes.hotfix}<x.y.z>\` — hotfix branches, cut from the trunk

### Rules

1. NEVER commit directly to \`${config.branches.trunk}\`${config.mode === 'git-flow' ? ` or \`${config.branches.dev}\`` : ''}. Always start a feature with \`gflow feature start <name>\`.
2. Every feature has a spec in \`specs/NNN-<name>/\` (spec.md, plan.md, tasks.md). Read it before writing code; update tasks.md checkboxes as tasks complete.
3. Semantic versioning is mandatory. Breaking changes → major, features → minor, fixes → patch. Releases are cut with \`gflow release start\` and finished with \`gflow release finish\` (merges to trunk, tags \`vX.Y.Z\`, backmerges).
4. Hotfixes branch from the trunk only: \`gflow hotfix start\`.
5. Keep commits small and scoped to a single task in tasks.md.

### Conventional commits (mandatory)

Every commit message MUST follow the conventional commits format:

\`\`\`
<type>(<scope>)[!]: <message>
\`\`\`

Types (per @commitlint/config-conventional, Angular convention):

| type | use for | semver effect |
| ---- | ------- | ------------- |
| \`feat\` | new features | minor bump |
| \`fix\` | bug fixes | patch bump |
| \`perf\` | performance improvements | patch bump |
| \`refactor\` | code change, no feature/fix | — |
| \`docs\` | documentation only | — |
| \`style\` | formatting, whitespace | — |
| \`test\` | adding/fixing tests | — |
| \`build\` | build system, dependencies | — |
| \`ci\` | CI configuration | — |
| \`chore\` | maintenance, scaffolding | — |
| \`revert\` | reverting a commit | — |

- Append \`!\` after the type/scope (e.g. \`feat(api)!:\`) for breaking changes → major bump.
- Scope is lowercase and optional: \`fix(auth): correct token expiry\`.
- Message is imperative, lowercase, no trailing period.
- Use \`gflow commit\` for guided commits, or \`gflow commit --type feat --scope auth --message "add login"\` non-interactively.
- \`gflow release start\` infers the semver bump from these types — accuracy here directly controls versioning.

### Common commands

\`\`\`sh
gflow status                  # workflow dashboard
gflow feature start <name>    # branch + spec scaffold
gflow feature finish          # merge back, clean up
gflow release start           # interactive semver bump
gflow release finish          # merge, tag, backmerge
gflow hotfix start            # patch branch from trunk
gflow spec new <name>         # standalone spec scaffold
gflow commit                  # guided conventional commit
gflow install hooks           # enforce conventional commits via commit-msg hook
\`\`\`
`;
}

function claudeCommand(name: string, description: string, body: string): string {
	return `---
description: ${description}
---

${body}
`;
}

export type AgentFile = {
	path: string;
	content: string;
};

export function claudeFiles(config: Gf2Config): AgentFile[] {
	return [
		{
			path: 'CLAUDE.md',
			content: workflowReference(config),
		},
		{
			path: '.claude/commands/gflow-feature.md',
			content: claudeCommand(
				'gflow-feature',
				'Start a new gflow feature branch with spec scaffold',
				`Start a new feature using the gflow workflow for: $ARGUMENTS

1. Run \`gflow feature start\` with a kebab-case name derived from the request.
2. Read the generated spec in \`specs/\` and flesh out spec.md, plan.md and tasks.md from the user's request — ask clarifying questions first if requirements are ambiguous.
3. Implement the tasks one at a time, checking them off in tasks.md as you go. Every commit must be conventional (\`type(scope): message\` — feat/fix/perf/refactor/docs/style/test/build/ci/chore/revert); use \`gflow commit\`.
4. When all acceptance criteria pass, run \`gflow feature finish\`.`,
			),
		},
		{
			path: '.claude/commands/gflow-release.md',
			content: claudeCommand(
				'gflow-release',
				'Cut a gflow release with semantic versioning',
				`Prepare and cut a release using the gflow workflow.

1. Review merged features since the last tag (\`git log\` on the latest \`v*\` tag) and propose the correct semver bump: breaking → major, features → minor, fixes → patch. Confirm with the user.
2. Run \`gflow release start\` and select the agreed bump.
3. Update the changelog/release notes on the release branch.
4. Run \`gflow release finish\` and report the new tag.`,
			),
		},
		{
			path: '.claude/commands/gflow-spec.md',
			content: claudeCommand(
				'gflow-spec',
				'Write or refine a gflow feature spec',
				`Write a specification for: $ARGUMENTS

1. Run \`gflow spec new\` with a kebab-case name if no spec exists yet.
2. Draft spec.md: user stories, functional/non-functional requirements, acceptance criteria, out of scope. Be concrete and testable — this spec drives implementation.
3. Draft plan.md and break work into ordered, independently verifiable tasks in tasks.md.
4. Ask the user to review before any implementation starts.`,
			),
		},
	];
}

export function devinFiles(config: Gf2Config): AgentFile[] {
	return [
		{
			path: 'AGENTS.md',
			content: workflowReference(config),
		},
		{
			path: '.devin/skills/gflow-workflow/SKILL.md',
			content: `---
name: gflow-workflow
description: Execute the gflow branch/trunk workflow — feature branches with spec-driven development, semver releases and hotfixes via the gflow CLI. Use when starting or finishing features, cutting releases, writing specs, or applying hotfixes in this repository.
---

# gflow workflow

${workflowReference(config)}

## Agent playbook

### Starting work

1. Run \`gflow status\` to orient: mode, version, in-flight branches.
2. Run \`gflow feature start <kebab-case-name>\`. This creates the branch and a spec scaffold under \`specs/\`.
3. Before writing code, fill in the spec: requirements in \`spec.md\`, approach in \`plan.md\`, ordered verifiable steps in \`tasks.md\`.

### Implementing

- Work through tasks.md in order; check off each task as it verifiably passes.
- One task per commit, always conventional format (\`type(scope): message\`). Reference the task id in the body, e.g. \`feat(parser): handle empty input\\n\\nT2\`.
- Prefer \`gflow commit --type <type> --message "<msg>"\` so the message is validated.

### Finishing

- Verify every acceptance criterion in spec.md first.
- Run \`gflow feature finish\` — it merges back with \`--no-ff\` and deletes the feature branch.

### Releasing

- Determine the semver bump from merged work since the last \`v*\` tag.
- \`gflow release start\` → update release notes → \`gflow release finish\`.
`,
		},
	];
}
