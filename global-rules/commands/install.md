---
description: Install Diego's global CLAUDE.md into ~/.claude
allowed-tools: Bash(bash:*), AskUserQuestion
---

Install the global CLAUDE.md with the bundled script. The script does all the work; you only relay the choice.

1. Run `bash "${CLAUDE_PLUGIN_ROOT}/scripts/install.sh"`.
2. If it exits with code 10, the current file differs. Show its stdout in a `diff` block, then ask with
   AskUserQuestion: "Replace your current ~/.claude/CLAUDE.md?" with `Replace` / `Cancel`.
   On `Cancel`, say nothing was changed and stop. On `Replace`, run the script again with `--replace`.
3. If it exits with any other non-zero code, show its stderr as is and stop.
4. If it exits with code 0, show its stdout.
