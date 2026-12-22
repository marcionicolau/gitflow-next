# Implementation Plan: fix-tui-known-issues

- `editorInput.tsx`: keep line state in a ref so successive events see each other; normalise control characters.
- `lib/tui/interactive.tsx`: `<Interactive hint>` renders prompts only when raw mode is supported.
- `lib/ui.tsx`: `Failure`/`Cancelled` set the exit code; `<Static>` only on a TTY.
- `feature/finish.tsx`: `[name]` argument and `--yes`.
- `commit.tsx`: route `--type` without message through the scope prompt.

Verification: typecheck, tmux for terminal flows, closed stdin for scripted ones, scratch repo.
