# Contributing to gitflow-next

Thanks for your interest in contributing! This project practices what it preaches:
development follows the **gfn workflow** — git-flow branching, conventional commits,
semantic versioning, and spec-driven development.

## Getting set up

```sh
git clone https://github.com/marcionicolau/gitflow-next.git
cd gitflow-next
pnpm install
pnpm build
```

## The workflow

1. **Pick or file an issue first** — for anything beyond a trivial fix, so the approach
   can be discussed before you invest time.
2. **Never commit directly to `main` or `develop`.** Branch off `develop`:

   ```sh
   gfn feature start <kebab-case-name>   # or plain: git checkout -b feature/<name> develop
   ```

   (Building gfn with itself is encouraged but not required for contributors —
   plain git branches named `feature/...` are fine.)
3. **Specs for features** — non-trivial features get a spec under `specs/NNN-<name>/`
   (spec.md, plan.md, tasks.md). Use `gfn spec new <name>` or copy an existing spec as a template.
4. **Conventional commits are mandatory**: `<type>(<scope>)[!]: <message>` —
   feat/fix/perf/refactor/docs/style/test/build/ci/chore/revert. Mark breaking changes
   with `!`. Release versioning is inferred from these types, so accuracy matters.
   Run `gfn install hooks` to enforce this locally.
5. **Verify before pushing**: `pnpm typecheck` must pass; test CLI changes manually
   in a scratch repo (`node build/cli.js ...`).
6. **Open the PR against `develop`**, not `main`. Fill in the PR template.

## What happens next

- A maintainer reviews; at least one approval is required and conversations must be resolved.
- Merges use merge commits (no squash/rebase requirements) — the git-flow model keeps
  feature history intact.
- Releases are cut by maintainers with `gfn release start`/`finish`; semver bumps are
  inferred from conventional commit types, and `CHANGELOG.md` is generated automatically.

## Reporting security issues

Please do **not** open public issues for vulnerabilities — see [SECURITY.md](SECURITY.md).

## Code of conduct

Participation is covered by the [Code of Conduct](CODE_OF_CONDUCT.md).
