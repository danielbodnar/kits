# Agent skills

Skills for coding agents working in this repository. Each lives in `skills/<name>/` with a `SKILL.md` and, for the repository's own skills, an `evals/evals.json`. `.claude/skills/<name>` links here so Claude Code finds them; other agents read this folder directly.

| Skill                        | Use                                                                                            |
| ---------------------------- | ---------------------------------------------------------------------------------------------- |
| `kits-developer`             | Architecture, constraints, testing and debugging for `core/`, `kits/`, `templates/` and `cli/` |
| `kits-code-review`           | Static pull request review against this repository's rules                                     |
| `pr-writer`                  | Pull request titles and bodies                                                                 |
| `changeset`                  | Changesets and changelog lines                                                                 |
| `merge`                      | Merging `main` into a long-lived branch: conflicts, stale changesets, CI                       |
| `triage`                     | Reproduce, diagnose, verify and fix a bug report                                               |
| `writing-comments`           | Source comments                                                                                |
| `analyze-github-action-logs` | Where time goes in workflow runs                                                               |
| `adversary-blue`             | An independent alternative to a pull request's change                                          |
| `adversary-purple`           | Compare a pull request with the blue alternative                                               |
| `openspec*`                  | Plan changes with OpenSpec (installed by `openspec init`)                                      |

## Adding a skill

1. Create `skills/<name>/SKILL.md` with `name` and `description` front matter. `name` matches the folder.
2. Add `skills/<name>/evals/evals.json` with three cases.
3. Link it: `ln -s ../../.agents/skills/<name> .claude/skills/<name>`.
4. Run `bun run eval:skills:validate`.

## Evals

```sh
bun run eval:skills:validate          # offline: manifests, front matter, links
bun run eval:skills changeset 1       # one live case; calls Claude
bun run eval:skills                   # every case
```

Live runs use the `claude` CLI and cost tokens. See the header of `scripts/eval-skills.ts` for models and limits.

## Credit

Adapted from withastro/astro (MIT).
