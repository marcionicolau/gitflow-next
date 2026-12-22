# Specification: oss-community-setup

## Overview

Add standard open-source community files: GitHub issue templates (bug/feature forms), PR template, CONTRIBUTING, CODE_OF_CONDUCT, SECURITY, plus README badges. Repo-side settings (protection, labels, topics) are done separately via gh.

## Requirements

### Functional

- [ ] FR-1: Issue forms for bug reports and feature requests (YAML forms, not bare markdown), plus config.yml with blank issues enabled.
- [ ] FR-2: PR template referencing conventional commits and the spec workflow.
- [ ] FR-3: CONTRIBUTING.md describing the gfn workflow for contributors.
- [ ] FR-4: CODE_OF_CONDUCT.md (Contributor Covenant) and SECURITY.md with private reporting instructions.
- [ ] FR-5: README badges: release/tag, license, conventional commits, node version, package (GPR).

## Acceptance Criteria

- [ ] AC-1: YAML files parse; markdown renders; badge URLs valid format.

## Out of Scope

- CI workflows, funding file.

## Open Questions

- None.
