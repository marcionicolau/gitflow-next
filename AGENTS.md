# AGENTS.md

<!-- gfn:start -->
## Branching workflow (gitflow-next)

This repository uses **gitflow-next** (git-flow mode) with semantic versioning and spec-driven development. Use the `gfn` CLI instead of raw `git branch`/`git merge` for workflow operations.

### Branches

- `main` — production mainline; releases and hotfixes merge into it and version tags are cut there
- `develop` — integration branch; features branch off it and merge back into it
- `feature/<name>` — feature branches, one per spec
- `release/<x.y.z>` — release preparation branches
- `hotfix/<x.y.z>` — hotfix branches, cut from the mainline

### Rules

1. NEVER commit directly to `main` or `develop`. Always start a feature with `gfn feature start <name>`.
2. Every feature has a spec in `specs/NNN-<name>/` (spec.md, plan.md, tasks.md). Read it before writing code; update tasks.md checkboxes as tasks complete.
3. Semantic versioning is mandatory. Breaking changes → major, features → minor, fixes → patch. Releases are cut with `gfn release start` and finished with `gfn release finish` (merges to main, tags `vX.Y.Z`, backmerges).
4. Hotfixes branch from the mainline only: `gfn hotfix start`. Only `fix`/`perf` commits belong on hotfix branches — `gfn hotfix finish` warns and flips its default to No if it finds `feat` or breaking commits.
5. Keep commits small and scoped to a single task in tasks.md.

### Conventional commits (mandatory)

Every commit message MUST follow the conventional commits format:

```
<type>(<scope>)[!]: <message>
```

Types (per @commitlint/config-conventional, Angular convention):

| type | use for | semver effect |
| ---- | ------- | ------------- |
| `feat` | new features | minor bump |
| `fix` | bug fixes | patch bump |
| `perf` | performance improvements | patch bump |
| `refactor` | code change, no feature/fix | — |
| `docs` | documentation only | — |
| `style` | formatting, whitespace | — |
| `test` | adding/fixing tests | — |
| `build` | build system, dependencies | — |
| `ci` | CI configuration | — |
| `chore` | maintenance, scaffolding | — |
| `revert` | reverting a commit | — |

- Append `!` after the type/scope (e.g. `feat(api)!:`) for breaking changes → major bump.
- Scope is lowercase and optional: `fix(auth): correct token expiry`.
- Message is imperative, lowercase, no trailing period.
- Use `gfn commit` for guided commits, or `gfn commit --type feat --scope auth --message "add login"` non-interactively.
- `gfn release start` infers the semver bump from these types — accuracy here directly controls versioning.

### Common commands

```sh
gfn status                  # workflow dashboard
gfn feature start <name>    # branch + spec scaffold
gfn feature finish          # merge back, clean up
gfn release start           # interactive semver bump
gfn release finish          # merge, tag, backmerge
gfn hotfix start            # patch branch from main
gfn spec new <name>         # standalone spec scaffold
gfn commit                  # guided conventional commit
gfn install hooks           # enforce conventional commits via commit-msg hook
```
<!-- gfn:end -->
