# Specification: readme-install-gpr

## Overview

Update README install instructions to reflect publication as `@marcionicolau/gitflow-next` on GitHub Packages: scoped install command plus the consumer-side auth requirement (read:packages token).

## Requirements

### Functional

- [ ] FR-1: Install section shows `pnpm add -g @marcionicolau/gitflow-next` (and npm equivalent).
- [ ] FR-2: Documents the required ~/.npmrc setup for consumers (scoped registry + token note, no secrets).

## Acceptance Criteria

- [ ] AC-1: Instructions match what a fresh consumer actually needs to install the CLI.

## Out of Scope

- npmjs.org publishing docs.

## Open Questions

- None.
