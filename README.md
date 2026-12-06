# kits

Starter kits for Cloudflare Workers, one per UI kit or design system. Each kit is a full product starter:

- a landing page and a SaaS app;
- auth with Better Auth, for the browser, the CLI and MCP clients;
- an HTTP API, a CLI and an MCP server built from the same Zod schemas;
- Diátaxis docs and EmDash CMS;
- light and dark themes with several palettes.

All of it runs as one Worker on D1, R2 and KV.

> [!NOTE]
> Plans live in OpenSpec: [ui-kit-templates](openspec/changes/ui-kit-templates/proposal.md) and [repo-automation](openspec/changes/repo-automation/proposal.md). The [AGENTS.md](AGENTS.md#specs) index lists each with its status.

## How it fits together

One Worker serves everything. `src/worker.ts` sends the API, MCP and OAuth discovery paths to a Hono app and everything else to Astro and EmDash.

![Request flow through the one Worker: API, MCP and OAuth paths go to Hono and Better Auth; everything else passes the setup gate to EmDashWorker and its seeding middleware; both write to one D1 database](docs/diagrams/request-flow.svg)

Each kit is generated from the shared core plus its own UI layer, committed under `templates/`, and mirrored to its own repository. That's what makes all four install paths work.

![Generate pipeline: core/template and kits/<kit> are merged by bun run generate into templates/<kit>-template, which the Deploy button and C3 read directly; bun run mirror pushes it to <owner>/<kit>-template, which bun create and Workers Builds use](docs/diagrams/generate-pipeline.svg)

[docs/architecture.md](docs/architecture.md) covers both in detail, along with which tables in D1 belong to whom.

## Layout

| Path                                   | What's there                                                                                  |
| -------------------------------------- | --------------------------------------------------------------------------------------------- |
| [`core/`](core/)                       | Shared source copied into every template. See [core/README.md](core/README.md).               |
| `kits/<kit>/`                          | One UI layer per kit: `kit.json`, Astro layouts and components, theme adapter, seed copy      |
| `templates/<kit>-template/`            | Generated, self-contained templates. Never edited by hand.                                    |
| [`cli/`](cli/)                         | Monorepo tooling: generate, lint, mirror, Workers Builds. See [cli/README.md](cli/README.md). |
| [`docs/`](docs/)                       | Architecture, contributing guide, dependency scores, diagrams and screenshots                 |
| [`openspec/`](openspec/)               | Plans: work in progress under `changes/`, history under `changes/archive/`                    |
| [`.agents/skills/`](.agents/README.md) | Skills for coding agents, with evals                                                          |
| [`scripts/`](scripts/)                 | Skill evals, docs tooling, Socket scoring                                                     |

`kits/` and `templates/` appear once the first kit, oat, lands.

## Develop

```sh
bun install
bun run check   # lint, format check, tests, stale templates, eval manifests, docs
```

| Command                        | What it does                                                                            |
| ------------------------------ | --------------------------------------------------------------------------------------- |
| `bun lint`                     | oxlint                                                                                  |
| `bun format`                   | Biome, writes fixes                                                                     |
| `bun test`                     | Tests for `cli/` and `scripts/`                                                         |
| `bun run generate`             | Writes `templates/<kit>-template` from `core/` and `kits/<kit>/`                        |
| `bun run docs:diagrams`        | Renders `docs/diagrams/*.lini` to SVG (needs [lini](https://github.com/monfa-red/lini)) |
| `bun run docs:screenshots`     | Captures `docs/screenshots/` from a running `wrangler dev`                              |
| `bun run eval:skills:validate` | Checks the skill eval manifests offline                                                 |

> [!TIP]
> Branches, pull requests, reviews and changesets are covered in [docs/contributing.md](docs/contributing.md).

## Licence

MIT. `cli/` is derived from [cloudflare/templates](https://github.com/cloudflare/templates) and keeps its MIT notice in [cli/LICENSE](cli/LICENSE).
