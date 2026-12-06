# Contributing

Every change goes through a pull request. Nothing is committed to `main` directly.

![Contributing flow: branch from main, run bun run check, open a pull request with a changeset if cli/ changed, then CI and a Copilot review run; fix comments and repeat until both are green, then merge](diagrams/contributing-flow.svg)

## Branch

```sh
git switch main
git pull --ff-only
git switch -c <type>/<short-name>   # feat/oat-kit, fix/setup-gate-cookie, docs/architecture
```

Commits are signed and follow [Conventional Commits](https://www.conventionalcommits.org/): `feat:`, `fix:`, `docs:`, `chore:`, `ci:`, `test:`. Keep each commit to one idea.

## Check locally

`bun run check` runs everything CI runs except OpenSpec validation:

| Step            | Command on its own                      | Fix                                                                       |
| --------------- | --------------------------------------- | ------------------------------------------------------------------------- |
| Lint            | `bun lint`                              | Edit the code. oxlint reports correctness errors and suspicious warnings. |
| Format          | `bun run format:check`                  | `bun format`                                                              |
| Tests           | `bun test`                              | Tests live in `cli/test/` and `scripts/*.test.ts`.                        |
| Stale templates | `bun cli/src/index.ts generate --check` | `bun run generate`, then commit `templates/`                              |
| Eval manifests  | `bun run eval:skills:validate`          | See [.agents/README.md](../.agents/README.md#adding-a-skill)              |
| Docs            | `bun run docs:check`                    | `bun run docs:diagrams`; fix the links it lists                           |

CI also runs `bunx @fission-ai/openspec@2.3.0 validate --all --strict`. Run it yourself when you touch `openspec/`.

> [!TIP]
> Never edit `templates/` by hand. Change `core/` or `kits/<kit>/` and run `bun run generate`. The pull request should name the source change.

## Changesets

`cli/` is a workspace package, and Changesets versions it even while it's private. A pull request that changes `cli/` needs a changeset:

```sh
bun changeset
```

Changes to `core/`, `kits/`, `templates/`, `docs/`, `scripts/` or the repository root need none. The `Changeset coverage` job in CI runs `bun changeset status` against the base branch and fails when one is missing. The [changeset skill](../.agents/skills/changeset/SKILL.md) covers wording.

## Pull request

```sh
git push -u origin HEAD
gh pr create
```

The [pull request template](../.github/PULL_REQUEST_TEMPLATE.md) asks for what changed, how it was tested, and which docs changed. If the change implements OpenSpec tasks, name the change and the task numbers.

Then ask Copilot for a review:

```sh
gh pr edit <number> --add-reviewer @copilot
```

## Review and CI

Two things have to be green before a merge:

- [ ] **CI.** The `Check` workflow: lint, format, tests, templates, eval manifests, docs, OpenSpec, and changeset coverage.
- [ ] **Review.** Every Copilot comment is either fixed in a new commit or answered with a one-line reason it doesn't apply.

Fix in new commits on the same branch rather than amending, so the review history stays readable. Merge once both are done.

<details>
<summary>Maintainer-only review jobs</summary>

Users with triage access can add labels that start Claude jobs from [`.github/workflows/claude.yml`](../.github/workflows/claude.yml):

| Label           | What runs                                                                                   |
| --------------- | ------------------------------------------------------------------------------------------- |
| `pr: review`    | A static review with the `kits-code-review` skill                                           |
| `pr: adversary` | Blue builds its own solution from the base commit; purple compares it with the pull request |
| `issue: triage` | Reproduce, diagnose and propose a fix with the `triage` skill                               |

Commenting `@claude` works for owners, members and collaborators. Label jobs don't run on fork pull requests; push the branch here first. The design is in [openspec/changes/repo-automation/design.md](../openspec/changes/repo-automation/design.md#bot).

</details>

## Skill evals

The offline validator runs in `bun run check`. Live evals call Claude and cost tokens, so they don't run in CI. Run the cases for a skill when you change it:

```sh
bun run eval:skills changeset      # every case for one skill
bun run eval:skills changeset 1    # one case
```

The header of [`scripts/eval-skills.ts`](../scripts/eval-skills.ts) lists the models, budget cap and other settings.

## Docs

Docs use GitHub-flavoured Markdown: tables, task lists, alerts, `<details>` for long optional material, and relative links. `bun run docs:check` fails on a link to a missing file or heading.

### Diagrams

Diagrams are [Lini](https://github.com/monfa-red/lini) sources in [`docs/diagrams/`](diagrams/), each rendered to an SVG beside it. Don't edit the SVGs.

```sh
cargo install lini
lini fmt docs/diagrams/<name>.lini
bun run docs:diagrams
```

Embed the SVG with alt text that says what the diagram shows. Each SVG records the hash of its source, so `bun run docs:check` catches a source edited without a re-render, even in CI where lini isn't installed.

### Screenshots

[`scripts/screenshots.ts`](../scripts/screenshots.ts) captures `core/template` in light and dark into [`docs/screenshots/`](screenshots/). It needs a built template running under `wrangler dev` on a fresh local database. The script's header has the commands. It reads the setup token from `core/template/.dev.vars` and never writes it anywhere.

Playwright and Chromium come from mise, not from `package.json`.

## Dependencies

Score a package with Socket before adding or upgrading it, and record the result in [docs/dependencies.md](dependencies.md):

```sh
sh scripts/socket-score.sh name@1.2.3
```

> [!WARNING]
> Anything scoring under 90 on any dimension needs the owner's approval before it's installed, unless its family has standing approval. The list is in [docs/dependencies.md](dependencies.md).
