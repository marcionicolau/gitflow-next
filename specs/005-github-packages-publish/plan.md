# Implementation Plan: github-packages-publish

## Approach

Edit package.json (name, publishConfig, prepublishOnly). Refresh gh token with write:packages, write ~/.npmrc auth line, publish.

## Files to Touch

- package.json
- ~/.npmrc (outside repo)

## Risks

- Scoped rename is invisible to consumers today (package never published anywhere) — no migration needed.
