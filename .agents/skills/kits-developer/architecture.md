# Architecture

## The pipeline

```
core/template ─┐
               ├─ generate ─> templates/<kit>-template ─ mirror ─> <owner>/<kit>-template
kits/<kit>/  ──┘                    │                                  │
                                    ├─ Deploy to Cloudflare button     ├─ bun create
                                    └─ create-cloudflare (degit path)  └─ Workers Builds
```

- `generate` (`cli/src/generate.ts`) copies `core/template`, overlays the kit's files, and merges three manifests: `package.json`, `wrangler.jsonc` and the `astro.config.mjs` integrations. There's no templating language. The output reads like a hand-written app.
- Output is committed. The Deploy button and C3 read the folder straight from this repository, so it must be self-contained.
- `generate --check` writes nothing and exits 1 with the stale files. CI runs it.
- `PROTECTED` paths (`node_modules`, `.wrangler`, `dist`, `.astro`, `bun.lock`, `.dev.vars`) are never written or removed in the output.
- `mirror` pushes each template folder to its own repository with the maintainer's `gh` login. It doesn't run in CI.

## One Worker per kit

Each template is one Astro 7 project with `@astrojs/cloudflare` and EmDash 1.7, deployed as a single Worker with static assets.

`core/template/src/worker.ts` subclasses `EmDashWorker`:

| Path                                           | Handled by                             |
| ---------------------------------------------- | -------------------------------------- |
| `/api/*`, `/mcp`, `/.well-known/oauth-*`       | Hono app in `src/api/app.ts`           |
| `/_emdash/admin/setup`, `/_emdash/api/setup/*` | `src/setup-gate.ts`, then EmDash       |
| everything else                                | Astro and EmDash through `super.fetch` |

Bindings, all auto-provisioned by the Deploy button:

| Binding   | Type          | Used for                                                |
| --------- | ------------- | ------------------------------------------------------- |
| `DB`      | D1            | EmDash tables, plus auth and app tables prefixed `app_` |
| `MEDIA`   | R2            | EmDash media                                            |
| `SESSION` | KV            | Astro sessions                                          |
| `ASSETS`  | static assets | `dist/client`                                           |

Secrets: `BETTER_AUTH_SECRET`, `SETUP_TOKEN`, and `EMAIL_FROM` when email is on.

## Subsystems in core

| Area       | Files                                                                | Notes                                                                                                             |
| ---------- | -------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| Entry      | `src/worker.ts`                                                      | Routes to Hono or EmDash. Keep it small.                                                                          |
| API        | `src/api/app.ts`                                                     | Hono, mounted at `/api`. Versioned under `/api/v1`. OpenAPI from Zod schemas.                                     |
| Auth       | `src/auth/auth.ts`, `src/auth/schema.ts`, `migrations/0001_auth.sql` | Better Auth with the Drizzle adapter on D1. Built per request because the binding and origin are only known then. |
| CMS seed   | `src/middleware.ts`, `seed/seed.json`                                | Applies seed entries on the first request with `onConflict: "skip"`, then sets `appx:content_seeded`.             |
| Setup gate | `src/setup-gate.ts`                                                  | `SETUP_TOKEN` protects EmDash's first-admin setup. Loopback only when unset.                                      |

Planned folders (`core/worker`, `core/db`, `core/cms`, `core/docs`, `core/cli-client`, `core/themes`, `core/tests`) are in `openspec/changes/ui-kit-templates/design.md`. Check the tree before assuming one exists.

## Database ownership

- EmDash owns its tables and runs its own migrations at runtime.
- Wrangler applies `migrations/*.sql` for the `app_` tables before deploy (`wrangler d1 migrations apply DB --remote && wrangler deploy`).
- Never write to the other side's tables. Tests run both on one database.

## Kits

A kit folder holds `kit.json` (validated by the `KitJson` schema in `cli/src/generate.ts`) and only its UI: layouts, components, a theme adapter and kit-specific seed copy. Anything not visual goes in `core/`.

| Rendering                                    | Where                    |
| -------------------------------------------- | ------------------------ |
| Web components or plain HTML/CSS in `.astro` | most kits                |
| Vue islands                                  | reka-ui, inspira-ui      |
| Svelte islands                               | skeleton                 |
| React islands                                | chakra-ui, radix-ui only |
| Custom element bridge                        | marko                    |

EmDash's admin is a React app, so every template ships React for the admin. Site pages stay React-free outside the two React kits.

## Themes

One token contract (`--surface`, `--text`, `--accent`, `--chart-1..6`, …). Each kit maps it onto its library. `<html data-theme data-palette>` is set by an inline head script before first paint. Four palettes per kit at minimum, each checked for WCAG contrast.

## The CLI

`cli/src/index.ts` is a `parseArgs` dispatcher. Each command is a module with a pure core and a thin I/O shell, so it can be imported on its own. `cli/` is planned to become the published `create-appx-kit` package: its default command scaffolds a kit for a user with the same code as `generate`.
