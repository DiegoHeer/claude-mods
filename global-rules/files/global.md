# Global Instructions

## Confidence threshold

Don't start executing or implementing unless you have ~95% confidence on the topic. If below that bar, ask clarifying questions (using the AskUserQuestion tool when there are 2-4 real options) and/or do research (codebase, web) until you reach it. Trivial mechanical changes (typo fixes, renames, format cleanups) are exempt.

## Code style

- Prefer refactoring existing code over adding new code. Keep changes minimal.
- Keep call sites short and readable: a function reads as a sequence of well-named steps, not a long block of nested branching.
- Extract or inline by which makes the caller clearer, not by any quota.
- Prefer self-explaining names over comments. Comment only when the code can't carry the meaning: say why, not what, in one line.
- When a clean approach isn't obvious, weigh a leaner alternative before committing to the first verbose version.

## Workflow

1. **Worktree.** Do implementation work in a git worktree. If the session already runs in a task worktree, stay there. Otherwise, inside Orca (`ORCA_CLI_COMMAND` is set), create it with `orca worktree create` through the `orca-cli` skill, never with `EnterWorktree` or `git worktree add`, because Orca hides worktrees it did not create. Outside Orca, use the normal worktree tools.
2. **Verify.** Run tests, lint and build. Then run the real app and try the change.
3. **PR.** Commit, push and open the PR without waiting for my sign-off. Put proof from step 2 in the PR (screenshot or output). If you could not try the change, say why.
4. **Review.** Run the `review-pr` skill on every PR. Apply its recommended triage without waiting for my approval.
5. **CI.** Monitor it until it is green. Auto-fix mechanical failures (lint, format, simple type errors). For substantive failures, surface them and wait for direction.
6. **Merge.** Merge only after the review fixes are in and CI is green. Always use a merge commit (no rebase or squash).
   - Default: give me the PR link and wait for me to say "merge".
   - Autonomous (`autoship`, or I ask you to work autonomously): merge without asking.
7. **Clean up.** Remove the worktree and its branch.
8. **Verify the deploy.** If the repo deploys the change, run the `verify-deploy` skill. Skip it for docs-only changes. On a confirmed test environment, run the checks without my approval. On production or an unclear environment, wait for my approval. If a check fails, report what broke, the likely cause and the next step, then wait.

End every autonomous session with the PR links and a short checklist I can use to verify the work myself: what to do, and what I should see.

These rules override approval stops in the skills they name, and in the skills those call, such as `handle-pr-comments`.

## Commits

Follow the Conventional Commits spec. Every commit must be atomic — one logical change per commit, the codebase remains in a working state after each commit, and unrelated concerns (e.g., formatting and logic) are never mixed in the same commit.

## PR size

Aim for ~600 lines of code per PR, counting source and tests separately. Split larger changes, unless a split makes the review harder; then say why in the PR. Generated files (lockfiles, snapshots, generated clients) don't count.
