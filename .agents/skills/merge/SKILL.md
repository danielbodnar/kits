---

name: merge
description: Bring main into a long-lived kits branch and get it green again, in three steps - resolve conflicts, clean stale changesets, fix CI. Use when merging main into a feature or kit-batch branch, or when asked to resolve conflicts, clean changesets or fix CI after a merge.
---

# Merge

Steps, each in its own file:

| `step`              | File                                         | Does                                                                     |
| ------------------- | -------------------------------------------- | ------------------------------------------------------------------------ |
| `resolve-conflicts` | [resolve-conflicts.md](resolve-conflicts.md) | Resolves conflict markers after `git merge origin/main`                  |
| `clean-changesets`  | [clean-changesets.md](clean-changesets.md)   | Removes changesets that `main` already released                          |
| `fix-ci`            | [fix-ci.md](fix-ci.md)                       | Fixes lint, format, test and stale-template failures on the merge branch |

Read the `step` argument, then read and follow that file only. With no `step`, run them in the order above, stopping after any step that leaves work for a person.

## Rules for every step

- Never resolve `bun.lock` or anything under `templates/` by hand. Lockfiles come from `bun install`; templates come from `bun run generate`.
- Don't commit or push unless asked.
- Don't spawn subagents.
- Name every file you changed in the output.
