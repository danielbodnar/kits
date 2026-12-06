---

name: analyze-github-action-logs
description: Analyze recent GitHub Actions runs of a kits workflow to find wasted time, mistakes and fixes, including Claude bot runs. Use when asked to "analyze workflow logs", "review action runs", "why is CI slow" or "how did the bot do".
compatibility: Requires the gh CLI with read access to the repository.
---

# Analyze GitHub Action logs

Fetch recent runs of one workflow, find where time and effort went, and report concrete improvements. Report only. Don't edit workflows or skills.

## Input

| Name       | Required | Default                                                                        |
| ---------- | -------- | ------------------------------------------------------------------------------ |
| `workflow` | yes      | - (file name such as `check.yml` or `claude.yml`)                              |
| `repo`     | no       | the current repository (`gh repo view --json nameWithOwner -q .nameWithOwner`) |
| `count`    | no       | `5` completed runs                                                             |

## 1. List runs

```sh
gh run list --workflow=<workflow> -R <repo> --status=completed -L <count> \
  --json databaseId,displayTitle,conclusion,createdAt,updatedAt,event
```

Pick a mix of successes and failures. Prefer longer runs; they exercise more steps.

## 2. Save logs

```sh
mkdir -p .tmp/action-logs
gh run view <run_id> -R <repo> --log > .tmp/action-logs/<workflow>-<run_id>.log
```

Never write logs to `/tmp`. `.tmp/` is gitignored. Delete the folder when done, or say in the report that it's there.

## 3. Find step boundaries

Each line starts with `<job>\t<step>\t<timestamp>`. Find where steps start and end:

```sh
rg -n -a '##\[group\]|##\[error\]|##\[warning\]' .tmp/action-logs/<file>.log | head -80
```

For Claude bot runs (`claude.yml`), also find tool calls and skill use:

```sh
rg -n -a '"name":"(Skill|Bash|Edit|Write)"|"type":"result"' .tmp/action-logs/<file>.log | head -80
```

`-a` handles logs with null bytes.

## 4. Analyze each step

For a long log, hand each step's line range to a subagent so the raw log stays out of your context. Give it the file path, the line range, the run's title and event, and the skill file the step used, if any (`.agents/skills/<name>/SKILL.md`).

Ask each subagent for:

1. **Result.** Was the outcome right? For the bot: was the verdict or report correct?
2. **Time.** How long it took, a fair baseline, and where the rest went.
3. **Mistakes.** Failed commands retried unchanged, wrong tools, needless installs or rebuilds.
4. **Instruction compliance.** Where the run departed from the skill or workflow.
5. **Scope.** Work done that belonged to another step or job.
6. **Fixes.** Specific edits that would prevent each problem.

## 5. Report

### Per run

| Step | Time | Result | Time wasted | Top issue |
| ---- | ---- | ------ | ----------- | --------- |

### Patterns

Issues seen in more than one run or step. Common ones here:

- `bun install` without `--frozen-lockfile`, or installs repeated across steps
- `wrangler dev` left running, port clashes, or waiting on a server that never started
- full `bun test` runs where one file would do
- the bot reading files it already read, or ignoring the skill's tool limits
- `generate` run more than once with no source change in between
- permission errors from a job's `permissions:` block

### Recommendations

Ranked by time saved across the runs. For each:

1. **What to change**: the file and the edit.
2. **Why**: the pattern and the runs that show it.
3. **Impact**: estimated time saved per run.
