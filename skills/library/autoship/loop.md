# Autoship loop

These rules run after the user sends the `/goal` line. The run folder is the folder
that holds this `rules.md`. Read `progress.json` in it before each step, and update it
with the Write tool after each step.

The goal is the sign-off for every commit, push and merge in this run. It overrides
every sign-off or review pause in CLAUDE.md, in the plans or in the skills they name: do
their commit steps without waiting. For each `review-pr` triage, take the recommended
triage without waiting.

## Shell rules

- The session's own repo: one plain command per call, absolute paths, no `cd`, no
  `$(...)`, no heredocs. A worktree session refuses anything more complex.
- Another repo, or a worktree that this run created: start each command with
  `cd <path> && `. This also goes for the commands that skills such as `review-pr` run,
  and for builds and tests.
- Write files with the Write tool, not the shell.

## Each plan

Read the plan from `<run>/plans/`, not from the repo. One PR per plan, unless the plan
splits the work. Follow the PR size rule of the repo and the user (CLAUDE.md); with none,
aim for about 600 changed lines per PR. Split a bigger plan into PRs that each leave the
code working.

Work in a task worktree, never in a main checkout. Before the first PR in a repo:

1. If `worktrees` in `progress.json` has an entry for the repo (a resume), use it.
2. Otherwise run `git -C <repo> rev-parse --git-dir --git-common-dir`. Two different paths:
   `<repo>` is already a worktree, so use it as it is.
3. Otherwise create a worktree the way CLAUDE.md says. With no such rule:
   `git -C <repo> worktree add --detach <run>/worktrees/<repo-name> origin/<base>`.
   Add it to `worktrees`: `"<repo>": {"path": "<path>", "branch": "<its branch or null>"}`.
4. Copy the gitignored config that the build needs (`.env`, `local.properties`,
   `google-services.json`, ...) from the main checkout. Do not print it. Install the
   dependencies.

From then on, `<repo>` in every step means the worktree path.

For each PR, in plan order:

1. `git fetch origin`. If the branch is already in `progress.json` (a resume), switch
   to it with `git switch <branch>`. Otherwise `git switch -c <branch> origin/<base>`,
   and add the branch to `progress.json`.
2. Implement. Make atomic commits that follow the repo's commit rules. Stage only the
   files the work changed. Never commit plan or spec files. Push with
   `git push -u origin <branch>`, then `gh pr create`.
3. Run `review-pr <N>`. Approve the recommended triage yourself.
4. Wait for CI with a background command: `gh pr checks <N> --watch`. "No checks
   reported" right after a push: wait one minute and try once more. Still none and the
   user chose to merge without CI: go on.
5. CI fails on lint, format or a simple type error: fix it, push, wait again. Any other
   failure: see "When stuck".
6. `gh pr merge <N> --merge`. Then `git push origin --delete <branch>`,
   `git switch --detach origin/<base>` and `git branch -D <branch>`. Do not use
   `--delete-branch`: it fails in a worktree when the base branch is checked out
   elsewhere.
7. Update `progress.json`. Print the status block (see "Status block" in this file).

All commands in these steps follow the shell rules: a plain command in the session's own
repo, `cd <path> && ` in front for another repo or a worktree that this run created.

A plan is `done` when all its PRs are merged and none are left to make.

## End steps

Once all PRs of a part are merged:

- **API** and **Web:** wait until the last merge is live on staging. If one deploy covers
  all merges of the part, run `verify-deploy --deploy --env <staging>` once; otherwise
  run `verify-deploy <N> --env <staging>` per PR. When API and Web share one staging
  deploy, run it once. Approve its proposal yourself:
  - staging is a test environment (see `rules.md`): approve every check, also
    `[changes data]`
  - its target is production: data-changing checks stay on the manual list
  - a check needs a login or URL you do not have: move it to the manual list

  `VERIFIED` and `PARTLY VERIFIED` count as done. `FAILED`, or not live after its wait:
  see "When stuck".
- **App:** `git fetch origin`, then `git switch --detach origin/<base>`. Build the APK
  in the repo and copy it to the run folder. Post the path of the copy and a phone
  checklist: one line per behavior from the App PRs, with steps and expected result.

## When stuck

Stuck: a CI failure that is not lint, format or a simple type error; a merge conflict or
a merge that branch protection refuses; a review finding you cannot fix in the PR;
`verify-deploy` `FAILED` or not live; a command the session refuses; a fact only the
user has.

1. Set `"stuck": "<reason>"` in `progress.json`.
2. Send a `PushNotification` with one line: what blocks the run.
3. Print the status block, then one short message: what you need. End your reply.
4. The goal checker will prompt you again. While `stuck` is set, answer each prompt with
   only the status block and the same short message, and call no tools. After a few
   such replies Claude Code halts the goal loop and waits for the user. Do not retry
   the blocker on your own.
5. The user's answer clears `stuck`. Go on from there.

## Every turn

- Add 1 to `turn` in `progress.json` before you end a reply.
- End every reply with the status block. The goal checker reads only the chat.
- At `turn` = `max_turns` minus 1, if not done: post the final report with what is still
  open, and send a `PushNotification` that the turn limit is near.

## After a summary

Read `rules.md` and `progress.json` again. Check each open PR with
`gh pr view <N> --json state` and fix `progress.json` if it is behind. Go on from the
first plan that is not `done`.

## Finish

1. Remove each worktree in `worktrees`, then the branch created with it. Never use
   `--force`: if removal is refused, leave the worktree and name it in the final report.
2. Send a `PushNotification`: `autoship done`.
3. Post the final report (see "Final report" in this file).
