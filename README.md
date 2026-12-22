# gitflow-next

A TypeScript/[Ink](https://github.com/vadimdemedes/ink) CLI for branch/trunk workflows in modern,
AI-agentic, spec-driven development. Interactive when you want it, scriptable when your agent needs it.

gfn modernizes classic [git-flow](https://nvie.com/posts/a-successful-git-branching-model/) with:

- **Trunk or git-flow mode** — single-trunk with short-lived branches, or classic trunk+dev integration
- **Semantic versioning built-in** — releases infer their bump from conventional commits since the last tag
- **Spec-driven development** — every feature gets a `specs/NNN-<name>/` scaffold (spec → plan → tasks)
- **Conventional commits enforced** — `@commitlint/config-conventional` types, validated by an optional hook
- **Agent-native** — `gfn install agent {claude,devin}` writes workflow rules and skills your AI pair-programmer actually follows

## Install

```sh
npm install -g gitflow-next    # or: pnpm add -g gitflow-next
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
trunk (main)  ───── always releasable, tagged vX.Y.Z
dev (develop) ───── integration branch (git-flow mode only)
feature/<name> ──── one per spec, merged back with --no-ff
release/<x.y.z> ─── version bump + release notes, tagged on trunk
hotfix/<x.y.z> ──── patch branch cut from trunk
```

```sh
gfn                       # dashboard: mode, version, in-flight branches, agents

gfn feature start login   # branch off dev/trunk + scaffold specs/001-login/
#   ... fill in spec.md, plan.md, tasks.md, implement task by task ...
gfn commit                # guided conventional commit (type → scope → message → breaking?)
gfn feature finish        # merge --no-ff back, delete branch

gfn release start         # suggests bump: analyzes commits since last tag
#   Since last tag: 3 feat · 1 fix/perf · 0 breaking · 2 other
#   ❯ minor → 0.2.0  ← suggested
gfn release finish        # merge to trunk, tag vX.Y.Z, backmerge to dev, cleanup

gfn hotfix start          # patch branch from trunk
gfn hotfix finish         # same merge/tag/backmerge dance
```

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

## Configuration

`.gfnrc.json` in the repo root (created by `gfn init`, commit it):

```json
{
	"version": "0.2.0",
	"mode": "git-flow",
	"branches": {"trunk": "main", "dev": "develop"},
	"prefixes": {"feature": "feature/", "release": "release/", "hotfix": "hotfix/"},
	"versionFiles": ["package.json"],
	"agents": ["claude", "devin"]
}
```

`version` tracks the version being prepared/released; files in `versionFiles` get their
version bumped on `release start`/`hotfix start` automatically.

## Development

```sh
pnpm build           # tsc → build/
pnpm dev            # build + run
node build/cli.js --help
```

Built with [Pastel](https://github.com/vadimdemedes/pastel) — commands live in `src/commands/`,
shared workflow logic in `src/lib/`.
