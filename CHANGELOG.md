# Changelog

All notable changes to this project are documented in this file.

## 0.2.1 (2026-12-23)

### Bug Fixes

* **cli:** report gfn's own version outside its repository (fc1ee01)

## 0.2.0 (2026-12-23)

### Features

* **commit:** add message option (db0f6f5)

## 0.1.4 (2026-12-23)

### Bug Fixes

* **build:** bundle ui dependencies to support strict pnpm installs (e24fa3e)

## 0.1.3 (2026-12-22)

### Features

* **cli:** make prompts scriptable and fail cleanly without a terminal (afc5da2)
* **status:** suggest next commands on the dashboard (305cfe6)
* **tui:** cancel any prompt with esc (8c00e19)
* **commit:** add staged summary, type menu and header preview (9817f4f)
* **tui:** keep finished steps in scrollback with progress and timing (5195d1a)
* **tui:** add menu, inline validation and esc to editor input (a371419)
* **tui:** persist input history per repository (084f871)

### Bug Fixes

* **cli:** print output when stdout is not a terminal (318b4d3)
* **tui:** handle keys that arrive in one burst (01afac2)

## 0.1.2 (2026-12-22)

### Features

* **feature:** make feature start fully scriptable with --no-spec (2a6a2f5)
* **tui:** render task steps as cards with collapse and windowing (aef4cdf)
* **tui:** add status chrome and adopt editor input in feature and spec flows (908aebf)
* **tui:** adopt editor input in commit command (a58713e)
* **tui:** add editor input with history and autocomplete (671516b)

## 0.1.0 (2026-12-22)

### Features

* **changelog:** wire changelog generation into release and hotfix start (2abe4fb)
* **changelog:** add changelog generation lib (26666e5)
* **agent:** add gfn agent switch command (d546d80)
