# kits

Starter kits for Cloudflare Workers, one per UI kit or design system: landing page, SaaS app, auth, API, CLI, MCP server, Diátaxis docs, EmDash CMS, themes and CI/CD. Each kit is generated into `templates/<kit>-template` and mirrored to `appx-sh/<kit>-template`.

Plans go through OpenSpec: `openspec/changes/` holds work in progress, and archived changes are the history.

## Where to start

| To                                                  | Read                                                                                       |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| Understand the Worker, the generate pipeline and D1 | [docs/architecture.md](docs/architecture.md)                                               |
| See why each decision was made                      | [openspec/changes/ui-kit-templates/design.md](openspec/changes/ui-kit-templates/design.md) |
| Work on `core/`, `kits/`, `templates/` or `cli/`    | the [`kits-developer` skill](.agents/skills/kits-developer/SKILL.md)                       |
| Open a pull request                                 | [docs/contributing.md](docs/contributing.md)                                               |
| Add a dependency                                    | [docs/dependencies.md](docs/dependencies.md)                                               |

## Commands

```sh
bun install
bun run check            # everything CI runs except OpenSpec validation
bun lint                 # oxlint
bun format               # Biome, writes fixes
bun test                 # cli/test and scripts/*.test.ts
bun run generate         # regenerate templates/ after changing core/ or kits/
bun run docs:diagrams    # re-render docs/diagrams/*.lini after editing one
```

## Rules

- Never commit to `main`. Branch, open a pull request, and merge when CI and the review are green.
- Never edit `templates/` by hand. Change `core/` or `kits/<kit>/`, then run `bun run generate`.
- A change to `cli/` needs a changeset (`bun changeset`).
- Score every new or upgraded package with `sh scripts/socket-score.sh name@version` first. Under 90 needs the owner's approval.
- Never commit `.dev.vars` or print a secret from it.
- Docs are GitHub-flavoured Markdown in plain prose. Diagrams are Lini sources in `docs/diagrams/`, never Mermaid. Status belongs in OpenSpec and the index below, not in docs.
- Scratch data goes in `.tmp/<purpose>/`, which is ignored. Never `/tmp`.

> [!IMPORTANT]
> `core/template/` is copied into every generated template. Put notes about the core in `core/README.md`, not inside `template/`.

## Specs

- proposed 2026-12-05 — [openspec/changes/ui-kit-templates](openspec/changes/ui-kit-templates/proposal.md) — 26 kit templates from the ui-kits demos; reference kit (oat) first.
- in progress 2026-12-05 — [openspec/changes/repo-automation](openspec/changes/repo-automation/proposal.md) — agent skills with evals, Claude bot, CI and release workflows adapted from Astro; built and checked, owner setup and archive pending.
