# Proposal

## Why

The kits monorepo has no CI, no issue or pull request templates, no dependency updates and no agent skills beyond OpenSpec's. Astro's repository (`withastro/astro`, MIT) has a mature set of all of these: agent skills with evals, a review and triage bot, and GitHub Actions for checks, labels, releases and housekeeping. Adopting that set, rewritten for this project, gives the most capability for the least new design.

## What Changes

- Ten agent skills in `.agents/skills/`, rewritten for this project from Astro's: `kits-developer`, `kits-code-review`, `pr-writer`, `changeset`, `merge`, `triage`, `writing-comments`, `analyze-github-action-logs`, `adversary-blue` and `adversary-purple`. Claude Code reaches them through `.claude/skills/` symlinks, as it already does for OpenSpec's skills.
- One `evals/evals.json` per skill in Astro's format, and a Bun runner, `scripts/eval-skills.ts`, that validates every manifest offline and runs cases live with the `claude` CLI as subject and judge. No eval framework dependency.
- A Claude bot in `.github/workflows/claude.yml` using `anthropics/claude-code-action`, in place of Astro's Flue-based `factory.yml`. Labels `pr: review`, `pr: adversary` and `issue: triage` run the matching skills; `@claude` answers maintainers only.
- GitHub Actions adapted for Bun: checks, labels, dependency diffs, zizmor, Semgrep, duplicate pull requests, issue housekeeping, cache cleanup, preview releases and releases of the CLI with Changesets and npm trusted publishing.
- Dependabot for Bun and GitHub Actions instead of Renovate.
- A bug report form that names the kit, and a pull request template.

## Capabilities

### New Capabilities

- `agent-skills`: project skills, where they live, how agents find them, and the eval manifest each one carries.
- `skill-evals`: offline validation of eval manifests and live runs against the `claude` CLI.
- `repo-bot`: Claude in GitHub, triggered by labels and maintainer mentions.
- `repo-workflows`: checks, labels, security scans, issue housekeeping, dependency updates and releases.

### Modified Capabilities

None. The existing `kit-ci` and `template-tooling` capabilities in `ui-kit-templates` cover generated templates. This change covers the source monorepo's own automation.

## Impact

- New files under `.agents/`, `.claude/skills/`, `.github/` and `scripts/`, and root scripts `eval:skills` and `eval:skills:validate`. `bun run check` also validates the eval manifests.
- No new npm dependencies. CI runs `pkg-pr-new` and `@fission-ai/openspec` through `bunx` at pinned versions, scored with Socket.
- The owner sets up, by hand: the `CLAUDE_CODE_OAUTH_TOKEN` secret, the Claude GitHub App, the labels, npm trusted publishing for `create-appx-kit`, the pkg.pr.new app, and Dependabot alerts.
- Astro's `factory.yml`, benchmarks, docs, examples and announcement workflows aren't adopted (see design.md).
