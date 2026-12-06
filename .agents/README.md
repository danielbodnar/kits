# Agent skills

Skills for coding agents working in this repository. Each lives in `skills/<name>/` with a `SKILL.md` and, for the repository's own skills, an `evals/evals.json`. `.claude/skills/<name>` links here so Claude Code finds them; other agents read this folder directly.

| Skill                                                                      | Use                                                                                            |
| -------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| [`kits-developer`](skills/kits-developer/SKILL.md)                         | Architecture, constraints, testing and debugging for `core/`, `kits/`, `templates/` and `cli/` |
| [`kits-code-review`](skills/kits-code-review/SKILL.md)                     | Static pull request review against this repository's rules                                     |
| [`pr-writer`](skills/pr-writer/SKILL.md)                                   | Pull request titles and bodies                                                                 |
| [`changeset`](skills/changeset/SKILL.md)                                   | Changesets and changelog lines                                                                 |
| [`merge`](skills/merge/SKILL.md)                                           | Merging `main` into a long-lived branch: conflicts, stale changesets, CI                       |
| [`triage`](skills/triage/SKILL.md)                                         | Reproduce, diagnose, verify and fix a bug report                                               |
| [`writing-comments`](skills/writing-comments/SKILL.md)                     | Source comments                                                                                |
| [`analyze-github-action-logs`](skills/analyze-github-action-logs/SKILL.md) | Where time goes in workflow runs                                                               |
| [`adversary-blue`](skills/adversary-blue/SKILL.md)                         | An independent alternative to a pull request's change                                          |
| [`adversary-purple`](skills/adversary-purple/SKILL.md)                     | Compare a pull request with the blue alternative                                               |
| [`openspec*`](skills/openspec/SKILL.md)                                    | Plan changes with OpenSpec (installed by `openspec init`)                                      |

## Adding a skill

1. Create `skills/<name>/SKILL.md` with `name` and `description` front matter. `name` matches the folder.
2. Add `skills/<name>/evals/evals.json` with at least one case. Every skill here has three.
3. Link it: `ln -s ../../.agents/skills/<name> .claude/skills/<name>`.
4. Run `bun run eval:skills:validate`.

## Evals

```sh
bun run eval:skills:validate          # offline: manifests, front matter, links
bun run eval:skills changeset 1       # one live case; calls Claude
bun run eval:skills                   # every case
```

> [!WARNING]
> Live runs use the `claude` CLI and cost tokens, so they never run in CI. The header of [`scripts/eval-skills.ts`](../scripts/eval-skills.ts) lists the models and the per-run budget cap.

## Credit

Adapted from [withastro/astro](https://github.com/withastro/astro) (MIT).
