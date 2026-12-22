import type {Gf2Config} from '../config.js';

export const gfnSectionStart = '<!-- gfn:start -->';
export const gfnSectionEnd = '<!-- gfn:end -->';

function workflowReference(config: Gf2Config, opts: {speckit?: boolean} = {}): string {
	const devLine =
		config.mode === 'git-flow'
			? `- \`${config.branches.dev}\` — integration branch; features branch off it and merge back into it`
			: `- \`${config.branches.main}\` — single-branch mode: features branch off it and merge straight back into it`;

	const mainLine =
		config.mode === 'git-flow'
			? `- \`${config.branches.main}\` — production mainline; releases and hotfixes merge into it and version tags are cut there\n`
			: '';

	const speckitSection = opts.speckit
		? `### spec-kit interop

This repository also uses [spec-kit](https://github.com/github/spec-kit) (.specify/ present). Division of labor:

- **spec-kit** owns the inner spec loop: /speckit-specify, /speckit-clarify, /speckit-plan, /speckit-tasks, /speckit-implement — use these to author and implement specs.
- **gfn** owns the branch/release lifecycle: spec-kit feature branches (feature/NNN-slug, per .specify/extensions/git/git-config.yml) are ordinary gfn feature branches — merge them with \`gfn feature finish\`, cut releases with \`gfn release start\`.
- NEVER create or merge branches with raw git; let spec-kit create them (before_specify hook) or use \`gfn feature start\`.
- spec-kit auto-commits use conventional commits (commit_style: conventional) — same rules as everything else.

`
		: '';

	return `## Branching workflow (gitflow-next)

This repository uses **gitflow-next** (${config.mode} mode) with semantic versioning and spec-driven development. Use the \`gfn\` CLI instead of raw \`git branch\`/\`git merge\` for workflow operations.

### Branches

${mainLine}${devLine}
- \`${config.prefixes.feature}<name>\` — feature branches, one per spec
- \`${config.prefixes.release}<x.y.z>\` — release preparation branches
- \`${config.prefixes.hotfix}<x.y.z>\` — hotfix branches, cut from the mainline

### Rules

1. NEVER commit directly to \`${config.branches.main}\`${config.mode === 'git-flow' ? ` or \`${config.branches.dev}\`` : ''}. Always start a feature with \`gfn feature start <name>\`.
2. Every feature has a spec in \`specs/NNN-<name>/\` (spec.md, plan.md, tasks.md). Read it before writing code; update tasks.md checkboxes as tasks complete.
3. Semantic versioning is mandatory. Breaking changes → major, features → minor, fixes → patch. Releases are cut with \`gfn release start\` and finished with \`gfn release finish\` (merges to main, tags \`vX.Y.Z\`, backmerges).
4. Hotfixes branch from the mainline only: \`gfn hotfix start\`. Only \`fix\`/\`perf\` commits belong on hotfix branches — \`gfn hotfix finish\` warns and flips its default to No if it finds \`feat\` or breaking commits.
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
- Use \`gfn commit\` for guided commits, or \`gfn commit --type feat --scope auth --message "add login"\` non-interactively.
- \`gfn release start\` infers the semver bump from these types — accuracy here directly controls versioning.

${speckitSection}### Common commands

\`\`\`sh
gfn status                  # workflow dashboard
gfn feature start <name>    # branch + spec scaffold
gfn feature finish          # merge back, clean up
gfn release start           # interactive semver bump
gfn release finish          # merge, tag, backmerge
gfn hotfix start            # patch branch from main
gfn spec new <name>         # standalone spec scaffold
gfn commit                  # guided conventional commit
gfn install hooks           # enforce conventional commits via commit-msg hook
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

export function claudeFiles(config: Gf2Config, opts: {speckit?: boolean} = {}): AgentFile[] {
	return [
		{
			path: 'CLAUDE.md',
			content: workflowReference(config, opts),
		},
		{
			path: '.claude/commands/gfn-feature.md',
			content: claudeCommand(
				'gfn-feature',
				'Start a new gfn feature branch with spec scaffold',
				`Start a new feature using the gfn workflow for: $ARGUMENTS

1. Run \`gfn feature start\` with a kebab-case name derived from the request.
2. Read the generated spec in \`specs/\` and flesh out spec.md, plan.md and tasks.md from the user's request — ask clarifying questions first if requirements are ambiguous.
3. Implement the tasks one at a time, checking them off in tasks.md as you go. Every commit must be conventional (\`type(scope): message\` — feat/fix/perf/refactor/docs/style/test/build/ci/chore/revert); use \`gfn commit\`.
4. When all acceptance criteria pass, run \`gfn feature finish\`.`,
			),
		},
		{
			path: '.claude/commands/gfn-release.md',
			content: claudeCommand(
				'gfn-release',
				'Cut a gfn release with semantic versioning',
				`Prepare and cut a release using the gfn workflow.

1. Review merged features since the last tag (\`git log\` on the latest \`v*\` tag) and propose the correct semver bump: breaking → major, features → minor, fixes → patch. Confirm with the user.
2. Run \`gfn release start\` and select the agreed bump.
3. Update the changelog/release notes on the release branch.
4. Run \`gfn release finish\` and report the new tag.`,
			),
		},
		{
			path: '.claude/commands/gfn-spec.md',
			content: claudeCommand(
				'gfn-spec',
				'Write or refine a gfn feature spec',
				`Write a specification for: $ARGUMENTS

1. Run \`gfn spec new\` with a kebab-case name if no spec exists yet.
2. Draft spec.md: user stories, functional/non-functional requirements, acceptance criteria, out of scope. Be concrete and testable — this spec drives implementation.
3. Draft plan.md and break work into ordered, independently verifiable tasks in tasks.md.
4. Ask the user to review before any implementation starts.`,
			),
		},
	];
}

export function devinFiles(config: Gf2Config, opts: {speckit?: boolean} = {}): AgentFile[] {
	return [
		{
			path: 'AGENTS.md',
			content: workflowReference(config, opts),
		},
		{
			path: '.devin/skills/gfn-workflow/SKILL.md',
			content: `---
name: gfn-workflow
description: Execute the gfn branching workflow — feature branches with spec-driven development, semver releases and hotfixes via the gfn CLI. Use when starting or finishing features, cutting releases, writing specs, or applying hotfixes in this repository.
---

# gfn workflow

${workflowReference(config, opts)}

## Agent playbook

### Starting work

1. Run \`gfn status\` to orient: mode, version, in-flight branches.
2. Run \`gfn feature start <kebab-case-name>\`. This creates the branch and a spec scaffold under \`specs/\`.
3. Before writing code, fill in the spec: requirements in \`spec.md\`, approach in \`plan.md\`, ordered verifiable steps in \`tasks.md\`.

### Implementing

- Work through tasks.md in order; check off each task as it verifiably passes.
- One task per commit, always conventional format (\`type(scope): message\`). Reference the task id in the body, e.g. \`feat(parser): handle empty input\\n\\nT2\`.
- Prefer \`gfn commit --type <type> --message "<msg>"\` so the message is validated.

### Finishing

- Verify every acceptance criterion in spec.md first.
- Run \`gfn feature finish\` — it merges back with \`--no-ff\` and deletes the feature branch.

### Releasing

- Determine the semver bump from merged work since the last \`v*\` tag.
- \`gfn release start\` → update release notes → \`gfn release finish\`.
`,
		},
	];
}
