# claude-mods

My [Claude Code mods](https://code.claude.com/docs/en/plugins/mods/overview), shared as a plugin marketplace.
Mods need Claude Code v2.1.287 or later.

## Install

In a Claude Code session:

```
/plugin marketplace add DiegoHeer/claude-mods
/plugin install check-diff@claude-mods
/plugin install check-docs@claude-mods
/plugin install skills@claude-mods
/plugin install statusline@claude-mods
/plugin install global-rules@claude-mods
```

Update later with `/plugin marketplace update claude-mods`.

Upgrading from `review-diff` (or the older `branch-diff`): it was renamed, so the update
won't carry it over. Run `/plugin uninstall review-diff@claude-mods` (or
`branch-diff@claude-mods`), then `/plugin install check-diff@claude-mods`.

## Mods

### check-diff

`/check-diff` opens a pane with every file changed on this branch compared to its base,
committed, uncommitted and untracked work included, drawn like a pull request's
"Files changed" view.

The base is `git config check-diff.base` if set, else `origin/HEAD`, else the first of
`origin/main`, `origin/master`, `main`, `master` that exists. To pin it for a repo:
`git config check-diff.base develop`.

Worktrees: the pane follows the worktree Claude last worked in (the one it entered
with `EnterWorktree`, or the one holding the last file it edited), else the session's.
When the repo has more than one worktree, a `worktree` picker in the header pins the
pane to any of them; pick `follow Claude` to go back to following. Review comments stay
with the worktree they were written in.

- `f` switches between whole files and changed parts only
- `r` refreshes; the pane also refreshes on its own after Claude edits files or runs commands
- `w` steps to the next worktree, then back to `follow Claude` (shown with two or more worktrees)
- Press a file in the list to jump to it
- Files with uncommitted changes carry a `● uncommitted` tag
- Untracked files (not ignored) show in full with a `● new, untracked` tag, up to 50 of them
  (files over 1 MB are listed as binary, not drawn)

Review comments (terminal and desktop, needs the mouse):

- Click a line to comment on it; drag or shift-click to pick several lines
- Type the comment and press Enter to keep it as a draft (`✎` marks its lines)
- `s` sends all drafts to Claude as one review message

### check-docs

`/check-docs` opens a pane with the markdown files written in this conversation, such as
specs and plans, one tab per file, newest first. The selected file is drawn as formatted
markdown. Run `/check-docs` again to close it.

A file counts when Claude, or one of its subagents, wrote or edited a `.md` file with the
Write or Edit tool.

- `n` goes to the next tab, `p` to the previous one; press a tab to pick it
- `o` opens the selected file in VS Code (it runs `code <file>`, so the `code` command must
  be on your PATH)
- The pane refreshes on its own after Claude writes, edits or runs commands;
  a new file gets a tab without moving you off the one you are reading
- Tabs follow the conversation: a resume brings them back, `/clear` starts empty
- A deleted file keeps its tab; a file too long for the pane (about 100 000 characters) is cut

### skills

`/skills:install` copies skills from the plugin's `skills/library/` folder.
Claude asks which skills you want, then where: globally (`~/.claude/skills/`) or into
this repo (`.claude/skills/`). If a skill is already there, it asks to overwrite or skip.
Nothing is committed.

Installed skills are copies. After updating the plugin, run `/skills:install` again to
copy the new versions.

To add a skill to the library, put its folder (with `SKILL.md`) in `skills/library/`.

`/review-pr` reviews the current branch's PR with a fresh subagent and posts the findings
as inline comments. Then it triages all PR comments. After you approve the triage, it fixes,
commits, pushes and replies. It needs `handle-pr-comments` and `post-review-comments`
installed too, and offers `/skills:install` when one is missing.

`/autoship` sets up a run that ships the plans while you are away. It works out the
details from the plans and the chat, asks only what is still open, and writes a run
folder in `~/.claude/autoship/`. Then it gives you one `/goal` line: send it, and each
plan goes through a PR, `/review-pr`, green CI and a merge. API and Web work end with
`/verify-deploy` on staging; App work ends with an APK and a phone checklist. At the
end it gives you a short checklist of the main and critical items to verify. It needs
`review-pr`, `handle-pr-comments` and `post-review-comments` installed (`verify-deploy`
too for API and Web work), and auto mode on.

### statusline

Nothing happens until you run `/statusline:install`. It sets up the cship statusline
(Linux, x86_64 or aarch64):

- copies `cship-responsive.sh` and `cache-ttl.sh` to `~/.claude/`, and
  `cship-full.toml` and `cship-compact.toml` to `~/.config/`. A different file of your own
  at one of those paths is first saved as `<file>.statusline-backup`.
- downloads to `~/.local/bin`, after asking: cship (latest release, only if none is on
  your PATH) and starship 1.26.0 (sha256-checked, only if missing or older)
- writes the `statusLine` block to `~/.claude/settings.json`, after backing it up to
  `~/.claude/settings.json.statusline-backup`. If another statusLine is there, it asks first.

It needs `jq`, `curl`, `tar` and coreutils, and prints the install command if one is missing.
The line's files live in `statusline/files/`. After changing them and updating the plugin,
run `/statusline:install` again to copy the new versions.

`/statusline:uninstall` removes the `statusLine` block (or puts back the one it replaced),
backing up settings.json to `~/.claude/settings.json.statusline-uninstall-backup`. It puts
back your own saved files and deletes the rest. cship and starship stay in `~/.local/bin`.

```
bun test statusline
```

### global-rules

`/global-rules:install` copies my global `CLAUDE.md` to `~/.claude/CLAUDE.md`. If a different
file is already there, it shows the diff and asks before replacing it. The old file is saved as
`~/.claude/CLAUDE.md.global-rules-backup`; a later replace overwrites that backup.

The main copy is `global-rules/files/global.md`. To change the rules, edit it and push. Then, on
each machine, run this in a shell and run `/global-rules:install` in a new session:

```
claude plugin marketplace update claude-mods
claude plugin update global-rules@claude-mods
```

`plugin.json` has no `version` on purpose: with a fixed one, pushed rules don't reach machines
that already have the plugin.

Edits made directly in `~/.claude/CLAUDE.md` do not come back to this repo.

Its workflow rules use `review-pr`, `handle-pr-comments`, `post-review-comments`,
`verify-deploy` and `autoship`; install those with `/skills:install`. Inside Orca they also use
`orca-cli`, which is not in this library.

```
bun test global-rules
```

## Develop

```
claude plugin validate ./check-diff
claude plugin test ./check-diff
claude --plugin-dir ./check-diff

claude plugin validate ./check-docs
claude plugin test ./check-docs
claude --plugin-dir ./check-docs
```
