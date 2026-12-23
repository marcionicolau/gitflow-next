# gitflow-next

[![release](https://img.shields.io/github/v/release/marcionicolau/gitflow-next)](https://github.com/marcionicolau/gitflow-next/releases)
[![license](https://img.shields.io/github/license/marcionicolau/gitflow-next)](LICENSE)
[![Conventional Commits](https://img.shields.io/badge/Conventional%20Commits-1.0.0-yellow.svg)](https://conventionalcommits.org)
[![node >=20](https://img.shields.io/badge/node-%3E%3D20-brightgreen)](https://nodejs.org)
[![npm](https://img.shields.io/npm/v/@causerie/gitflow-next)](https://www.npmjs.com/package/@causerie/gitflow-next)

A TypeScript/[Ink](https://github.com/vadimdemedes/ink) CLI for branching workflows in modern,
AI-agentic, spec-driven development. Interactive when you want it, scriptable when your agent needs it.

gfn modernizes classic [git-flow](https://nvie.com/posts/a-successful-git-branching-model/) with:

- **Main or git-flow mode** — single-branch workflow, or classic main+dev integration
- **Semantic versioning built-in** — releases infer their bump from conventional commits since the last tag
- **Spec-driven development** — every feature gets a `specs/NNN-<name>/` scaffold (spec → plan → tasks)
- **Conventional commits enforced** — `@commitlint/config-conventional` types, validated by an optional hook
- **Agent-native** — `gfn install agent {claude,devin}` writes workflow rules and skills your AI pair-programmer actually follows
- **spec-kit interop** — `gfn install speckit` wires GitHub's spec-kit git extension into the same branch/semver lifecycle

## Install

The package is published to npm as [`@causerie/gitflow-next`](https://www.npmjs.com/package/@causerie/gitflow-next):

```sh
pnpm add -g @causerie/gitflow-next    # or: npm install -g @causerie/gitflow-next
```

This exposes two equivalent bins: **`gitflow-next`** and the short **`gfn`** —
all examples below use `gfn`.

### Build from source

```sh
pnpm install
pnpm build
pnpm add -g .    # puts `gfn` + `gitflow-next` on your PATH (pnpm v11+)
```

## Quick start

```sh
cd your-repo
gfn init                    # interactive setup: mode, branches, initial version
gfn install agent           # pick claude and/or devin (multi-select)
gfn install hooks           # enforce conventional commits locally
```

## The workflow

```
main        ───── always releasable, tagged vX.Y.Z
dev (develop) ───── integration branch (git-flow mode only)
feature/<name> ──── one per spec, merged back with --no-ff
release/<x.y.z> ─── version bump + release notes, tagged on main
hotfix/<x.y.z> ──── patch branch cut from main
```

```sh
gfn                       # dashboard: mode, version, in-flight branches, agents

gfn feature start login   # branch off dev/main + scaffold specs/001-login/
#   ... fill in spec.md, plan.md, tasks.md, implement task by task ...
gfn commit                # guided conventional commit (type → scope → message → breaking?)
gfn feature finish        # merge --no-ff back, delete branch

gfn release start         # suggests bump: analyzes commits since last tag
#   Since last tag: 3 feat · 1 fix/perf · 0 breaking · 2 other
#   ❯ minor → 0.2.0  ← suggested
gfn release finish        # merge to main, tag vX.Y.Z, backmerge to dev, cleanup

gfn hotfix start          # patch branch from main
gfn hotfix finish         # same merge/tag/backmerge dance
```

## Scripting and agents

Commands never prompt when given what they need:

```sh
gfn feature start login                  # add --no-spec to skip the spec
gfn commit --type feat "add login"       # or: --message "add login"
gfn feature finish login --yes
gfn release start --bump minor
gfn hotfix start --bump patch
gfn install agent claude
```

Without a terminal, a command that would have to prompt prints what to pass and exits with
status 1, as do failures and cancellations. `release finish` and `hotfix finish` always ask
for confirmation, so run them in a terminal.

## Conventional commits

Types per [@commitlint/config-conventional](https://github.com/conventional-changelog/commitlint/tree/master/@commitlint/config-conventional)
(Angular convention), and their semver effect:

| type | use for | semver |
| ---- | ------- | ------ |
| `feat` | new features | **minor** |
| `fix` | bug fixes | **patch** |
| `perf` | performance improvements | **patch** |
| `refactor` | code change, no feature/fix | — |
| `docs` | documentation | — |
| `style` | formatting | — |
| `test` | tests | — |
| `build` | build system/dependencies | — |
| `ci` | CI config | — |
| `chore` | maintenance | — |
| `revert` | reverting a commit | — |

Format: `<type>(<scope>)[!]: <message>` — append `!` for breaking changes (**major** bump).

Because types map to semver, `gfn release start` can infer the correct bump automatically.
`gfn install hooks` installs a `commit-msg` hook rejecting non-conventional messages.

## Agent integration

```sh
gfn install agent claude   # or: gfn install agent devin | --all
```

- **claude** — writes a managed section in `CLAUDE.md` (branching rules, commit conventions,
  command reference) plus slash commands: `/gfn-feature`, `/gfn-release`, `/gfn-spec`
- **devin** — writes a managed section in `AGENTS.md` plus a `.devin/skills/gfn-workflow/SKILL.md`
  skill with the full agent playbook

Re-running `install agent` updates the managed section in place — your own content in
`CLAUDE.md`/`AGENTS.md` outside the `<!-- gfn:start -->`…`<!-- gfn:end -->` markers is preserved.

### Switching agents

`gfn agent switch` replaces one agent integration with another in a single step:
it removes the previous agent's generated files, writes the new agent's setup,
updates the spec-kit interop config when `.specify/` is present, and records the
change in `.gfnrc.json`.

```sh
gfn agent switch claude    # devin → claude (omit the argument for an interactive picker)
```

You confirm exactly what happens before anything is deleted:

```
Switch agent integration to claude:
  · write/update claude files (managed docs merged, user content preserved)
  · remove devin integration files:
    - AGENTS.md
    - .devin/skills/gfn-workflow/SKILL.md
  · update spec-kit interop (.specify present)

Y/n
```

```
✔ Agent integration switched to claude.

Commit the changes so every agent session picks them up.
```

Notes on behavior:

- **User content survives the switch** — only the managed `<!-- gfn -->` section and
  gfn-generated files are removed; your own notes in `AGENTS.md`/`CLAUDE.md` are kept.
  Empty integration directories (`.devin/`, `.claude/`) are cleaned up.
- **Switching to the already-enabled agent refreshes its setup** — useful as a repair
  or update path after upgrading gfn:

```sh
gfn agent switch devin     # devin already active → rewrites/updates devin files, removes nothing
```

- **spec-kit linking is part of the switch** — if `.specify/` exists, the generated docs
  include the spec-kit interop playbook and `.specify/extensions/git/git-config.yml` is
  written/patched (`branch_prefix: feature`, `commit_style: conventional`).

Every command is agent-scriptable: pass arguments/options and no prompts appear, e.g.

```sh
gfn feature start user-auth
gfn commit "add login endpoint" --type feat --scope auth
gfn release start --bump minor
```

## Spec-driven development

```
specs/
  001-user-auth/
    spec.md    — what & why: user stories, requirements, acceptance criteria
    plan.md    — how: technical approach, files, risks
    tasks.md   — ordered, independently verifiable task checklist
```

The spec is the contract between you and the implementing agent: it reads the spec before
writing code and checks off tasks as they verifiably pass. `gfn spec new <name>` scaffolds
a spec standalone; `gfn feature start` offers to create one automatically.

## spec-kit integration

gfn interoperates with [spec-kit](https://github.com/github/spec-kit) (GitHub's spec-driven
development toolkit), in particular its **git extension**:

```sh
gfn install speckit
```

This writes or patches `.specify/extensions/git/git-config.yml` with two interop settings
(your other keys are preserved):

- **`branch_prefix: feature`** — spec-kit feature branches land in gfn's namespace as
  `feature/NNN-slug`, so the whole gfn lifecycle applies: finish them with
  `gfn feature finish`, release them with `gfn release start`
- **`commit_style: conventional`** — spec-kit's auto-commit hooks produce conventional
  commits, matching gfn's mandatory commit convention and semver inference

Division of labor: **spec-kit owns the inner spec loop** (`/speckit-specify`, `/speckit-plan`,
`/speckit-tasks`, `/speckit-implement` — run in your agent's chat); **gfn owns the branch
and release lifecycle**. Branch creation works from both sides with the same numbering
convention: gfn's own `feature start` also creates spec-kit-shaped `feature/NNN-slug`
branches matching `specs/NNN-slug/` one-to-one.

If spec-kit isn't initialized in the repo yet, the config is pre-seeded and you'll get the
bootstrap instructions (`uv tool install specify-cli`, then `specify init .`). When
`gfn install agent` detects `.specify/`, the generated `CLAUDE.md`/`AGENTS.md`/skill rules
include the interop playbook automatically.

## Configuration

`.gfnrc.json` in the repo root (created by `gfn init`, commit it):

```json
{
	"version": "0.2.0",
	"mode": "git-flow",
	"branches": {"main": "main", "dev": "develop"},
	"prefixes": {"feature": "feature/", "release": "release/", "hotfix": "hotfix/"},
	"versionFiles": ["package.json"],
	"agents": ["claude", "devin"]
}
```

`version` tracks the version being prepared/released; files in `versionFiles` get their
version bumped on `release start`/`hotfix start` automatically.

## Development

```sh
pnpm build          # typecheck + esbuild → build/
pnpm dev            # build + run
node build/cli.js --help
```

Built with [Pastel](https://github.com/vadimdemedes/pastel) — commands live in `src/commands/`,
shared workflow logic in `src/lib/`.

`scripts/build.mjs` bundles Pastel and `@inkjs/ui` into the published package, because
`@inkjs/ui` imports `react` without declaring it and crashes under strict pnpm installs.
Both are therefore `devDependencies`. When you add a runtime dependency, either list it in
`dependencies` and in the script's `external` array, or keep it in `devDependencies` to have
it bundled.
