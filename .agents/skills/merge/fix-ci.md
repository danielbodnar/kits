# Fix CI

Fix the failures CI reported on a merge branch. Conflicts are resolved; the code may not pass yet.

## Inputs

- `prNumber`: the merge pull request.
- `ciLogs`: the failing jobs and their output, supplied by the caller. If they're missing, fetch them with `gh run view <run_id> --log-failed`.

## Rules

1. **Install once, frozen if you can.** Run `bun install --frozen-lockfile`. If it fails only because the merge changed manifests, run `bun install` once to rebuild `bun.lock`, and report that the lockfile changed. Never delete `bun.lock`.
2. **Diff before reading.** Start from what the merge changed: `git diff origin/main...HEAD -- <file>`.
3. **Five minutes per failure.** If a failure isn't understood in five minutes, try the best theory, run the check, and iterate.
4. **Batch commands.** Combine related reads in one call.
5. **Smallest fix.** Change only what a failure needs. Don't refactor.

## Steps

### 1. Reproduce the failing checks

Run what CI runs, in order, and stop at the first failure:

```sh
bun lint
bun run format:check
bun test
bun cli/src/index.ts generate --check
bun run eval:skills:validate
```

### 2. Fix by kind

| Failure                        | Fix                                                                                                                                                 |
| ------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Format                         | `bun format`, then check the diff touches only merged files                                                                                         |
| Lint                           | Fix the code; don't add ignore comments to pass                                                                                                     |
| Test assertion                 | Read the test and the merged diff. If the branch's behaviour is intended, update the expectation; if `main`'s fix should carry over, fix the source |
| Import or type error           | Adapt to the API on the merged tree                                                                                                                 |
| `generate --check` stale files | `bun run generate` and stage `templates/`                                                                                                           |
| Eval manifest                  | Fix the manifest the error names                                                                                                                    |

### 3. Verify each fix

Run only the check or test file that failed:

```sh
bun test cli/test/<file>.test.ts
```

Don't pipe the output through `grep`. Read the pass and fail lines.

## Don't fix

- Failures that also fail on `main` (check with `git log origin/main -- <file>` and the latest `main` run).
- Live skill evals. CI doesn't run them.

## Output

- Which failures are fixed.
- Files changed.
- Whether `bun.lock` changed.
- Failures left, with the reason.

Don't commit or push unless asked.
