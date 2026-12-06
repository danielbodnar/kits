# Tasks

## 1. Skills

- [x] 1.1 Write `kits-developer` (SKILL.md plus architecture, constraints, testing, debugging) from the design doc, `core/template` and `cli/`; verify no Astro paths or pnpm commands remain
- [x] 1.2 Write `kits-code-review` with review areas for Workers settings, fluid layout, accessibility, theme contrast, generated templates and changesets; verify it names each area
- [x] 1.3 Write `pr-writer`, `changeset`, `writing-comments` and `analyze-github-action-logs`; verify commands match the root scripts
- [x] 1.4 Write `merge` (fix-ci, resolve-conflicts, clean-changesets) for this repo's lockfile and generated templates
- [x] 1.5 Write `triage` (reproduce with `generate` and `wrangler dev`, diagnose, verify, fix)
- [x] 1.6 Write `adversary-blue` and `adversary-purple` for this repo's checks
- [x] 1.7 Add `.agents/README.md` with the credit line and link each skill into `.claude/skills/`; verify every link resolves
- [x] 1.8 Add three eval cases per skill in Astro's format; verify `bun run eval:skills:validate` passes

## 2. Eval runner

- [x] 2.1 Write `scripts/eval-skills.ts` with offline `--validate` and live subject and judge runs on the `claude` CLI; verify with unit tests for the validator
- [x] 2.2 Add root scripts `eval:skills` and `eval:skills:validate`, and run validation in `bun run check`; verify `bun run check` passes
- [x] 2.3 Run one live case; verify the subject loads the skill and the judge grades every assertion

## 3. Bot

- [x] 3.1 Write `.github/workflows/claude.yml` with review, adversary (blue then purple), triage and mention jobs; verify `actionlint` and `zizmor` report nothing

## 4. Workflows and repo config

- [x] 4.1 Add `check.yml` (Bun, `bun run check`, OpenSpec strict, changeset status)
- [x] 4.2 Add labeler, dependency diff, zizmor, Semgrep and cache cleanup workflows
- [x] 4.3 Port `close-duplicate-prs` and `stale-issues` to TypeScript run by Bun; add their workflows and the needs-repro, wontfix and assign workflows
- [x] 4.4 Add `preview-release.yml` (pkg.pr.new) and `release.yml` (Changesets, npm trusted publishing)
- [x] 4.5 Add Dependabot, the bug report form, the issue config and the pull request template
- [x] 4.6 Pin every `uses:` to a commit SHA with its release tag; verify `actionlint` and `zizmor .github` report nothing

## 5. Close-out

- [x] 5.1 Run `bun lint`, `bun run format:check`, `bun test`, `bun run eval:skills:validate`, `actionlint`, `zizmor .github` and `bunx openspec validate repo-automation --strict`; verify all pass
- [x] 5.2 Add the change to the Specs index in `AGENTS.md`
