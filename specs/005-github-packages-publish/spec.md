# Specification: github-packages-publish

## Overview

Enable publishing the CLI to GitHub Packages npm registry from the maintainer's workstation. No CI: publishing is a local `pnpm publish` authenticated with the gh CLI token (refreshed with write:packages scope).

## Requirements

### Functional

- [ ] FR-1: Package renamed to `@marcionicolau/gitflow-next` (GPR requires owner-scoped names).
- [ ] FR-2: `publishConfig` routes `@marcionicolau` scope to https://npm.pkg.github.com.
- [ ] FR-3: `prepublishOnly` builds before publishing.
- [ ] FR-4: Auth via gh CLI token written to ~/.npmrc (user-level, never committed).

### Non-functional

- [ ] NFR-1: No GitHub Actions workflow — deliberately workstation-only publishing.

## Acceptance Criteria

- [ ] AC-1: `pnpm publish` succeeds and the package appears under the repo's Packages.
- [ ] AC-2: `pnpm typecheck` passes; version bump mechanics unaffected.

## Out of Scope

- CI publishing.
- npmjs.org publishing.

## Open Questions

- None.
