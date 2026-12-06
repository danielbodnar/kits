---

name: kits-developer
description: Guide for working in the kits monorepo, which generates Cloudflare Workers starter kits from core/ and kits/<kit>/ into templates/<kit>-template. Covers architecture, hard constraints, testing and debugging. Use when building a feature, fixing a bug, writing tests, or finding where something lives in core/, kits/, templates/ or cli/.
---

# Kits developer

Loads the context for a task in this repository. Read the file that matches the task, then work.

| Task                                      | Read first                                                           | Then                               |
| ----------------------------------------- | -------------------------------------------------------------------- | ---------------------------------- |
| Change shared code in `core/`             | [architecture.md](architecture.md), [constraints.md](constraints.md) | [testing.md](testing.md)           |
| Add or change a kit in `kits/<kit>/`      | [architecture.md](architecture.md)                                   | [constraints.md](constraints.md)   |
| Change the CLI in `cli/`                  | [architecture.md](architecture.md)                                   | [testing.md](testing.md)           |
| Fix a bug                                 | [debugging.md](debugging.md)                                         | [architecture.md](architecture.md) |
| Write or fix tests                        | [testing.md](testing.md)                                             | [constraints.md](constraints.md)   |
| Edit `wrangler.jsonc` or a Worker setting | [constraints.md](constraints.md)                                     | -                                  |

## Rules that bite first

1. Never edit `templates/<kit>-template` by hand. It's generated. Change `core/` or `kits/<kit>/` and run `bun run generate`. CI fails on stale output.
2. Code in `core/template/src` runs in workerd, not Node. Only `nodejs_compat` APIs are available.
3. Every `wrangler.jsonc` carries the house Worker settings. `bun cli/src/index.ts lint` checks them.
4. Layouts are fluid. No `max-width` page shell, no px breakpoints.
5. Bun only: `bun install`, `bun.lock`, `bun test`. No npm, pnpm or yarn lockfiles.
6. Plans go through OpenSpec in `openspec/changes/`. Don't start a feature that has no change behind it.

## Commands

```sh
bun install                      # root workspace (cli/)
bun lint                         # oxlint
bun format                       # Biome, writes
bun run format:check             # Biome, checks only
bun test                         # every *.test.ts under the root
bun run check                    # lint, format check, tests, generate --check, eval manifests
bun run generate [kit...]        # write templates/<kit>-template
bun cli/src/index.ts generate --check
bun cli/src/index.ts lint templates
bun changeset                    # add a changeset
bunx openspec validate --all --strict
```

Inside `core/template` (its own install, not a workspace):

```sh
bun install
bunx wrangler d1 migrations apply DB --local
bun run build
bunx wrangler dev
```

## Where things live

```
core/template/        shared app copied into every template (Astro + EmDash + Hono + Better Auth)
kits/<kit>/           kit.json and the kit's UI layer, overlaid on core
templates/<kit>-template/  generated, committed, mirrored to <owner>/<kit>-template
cli/                  generate, lint, mirror, builds, validate commands; becomes create-appx-kit
openspec/changes/     plans in progress; archive/ is history
.agents/skills/       these skills; .claude/skills/ links to them
scripts/              repo scripts (Socket scoring, skill evals)
```

## Not this skill

- Bug reports: use `triage`.
- Pull request review: use `kits-code-review`.
- Workflow log analysis: use `analyze-github-action-logs`.
