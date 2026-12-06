# core

Shared source for every kit. `bun run generate` copies [`template/`](template/) into each `templates/<kit>-template` and lays the kit's own files over it.

`template/` is a working Astro 7 and EmDash 1.7 project on its own. It's where the pieces every kit shares are built and checked before any kit uses them. [docs/architecture.md](../docs/architecture.md) explains how they fit; this page is a tour of the files.

> [!NOTE]
> This README sits outside `template/` on purpose. Everything inside `template/` is copied into every generated template.

## The pieces

| File                                                            | What it does                                                                                                                                                                                                     |
| --------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`src/worker.ts`](template/src/worker.ts)                       | Worker entry. Subclasses `EmDashWorker`, sends `/api`, `/mcp` and `/.well-known/oauth-*` to Hono and everything else to Astro and EmDash. Re-exports the classes EmDash's runtime expects from the entry module. |
| [`src/api/app.ts`](template/src/api/app.ts)                     | Hono app under `/api`: Better Auth at `/api/auth/*` and `/api/v1/health`.                                                                                                                                        |
| [`src/auth/auth.ts`](template/src/auth/auth.ts)                 | Better Auth with the Drizzle adapter on D1, built per request. Maps every model to an `app_` table.                                                                                                              |
| [`src/auth/schema.ts`](template/src/auth/schema.ts)             | Drizzle schema for the four `app_` tables, keyed by model name.                                                                                                                                                  |
| [`migrations/0001_auth.sql`](template/migrations/0001_auth.sql) | SQL for those tables. `wrangler d1 migrations apply` runs it before deploy.                                                                                                                                      |
| [`src/setup-gate.ts`](template/src/setup-gate.ts)               | Puts EmDash's first-admin setup behind the `SETUP_TOKEN` secret.                                                                                                                                                 |
| [`src/middleware.ts`](template/src/middleware.ts)               | Seeds the entries in `seed/seed.json` on the first request to a fresh database.                                                                                                                                  |
| [`seed/seed.json`](template/seed/seed.json)                     | EmDash seed: site settings, the `pages` collection and its first entry.                                                                                                                                          |
| [`src/pages/index.astro`](template/src/pages/index.astro)       | A minimal home page that lists the seeded pages. Kits replace it.                                                                                                                                                |
| [`wrangler.jsonc`](template/wrangler.jsonc)                     | Bindings (`DB`, `MEDIA`, `SESSION`, `ASSETS`), the EmDash cron, observability, Smart placement and Workers Cache.                                                                                                |
| [`astro.config.mjs`](template/astro.config.mjs)                 | Cloudflare adapter, EmDash on D1 and R2, and React for EmDash's admin only.                                                                                                                                      |

## Run it

```sh
cd core/template
bun install
cp .dev.vars.example .dev.vars    # then fill in SETUP_TOKEN and BETTER_AUTH_SECRET
bun run build
bunx wrangler d1 migrations apply DB --local
bunx wrangler dev --port 8791 --ip 127.0.0.1
```

`.dev.vars.example` lists both secrets and how to make them:

| Secret               | Purpose                          | Make one with          |
| -------------------- | -------------------------------- | ---------------------- |
| `SETUP_TOKEN`        | Opens EmDash's first-admin setup | any long random string |
| `BETTER_AUTH_SECRET` | Signs Better Auth sessions       | `openssl rand -hex 32` |

Check that the API and the database answer:

```console
$ curl http://127.0.0.1:8791/api/v1/health
{"status":"ok"}
```

## Home page

[`src/middleware.ts`](template/src/middleware.ts) applies the seed on the first request, so a fresh database shows content straight away. The home page lists the entries in the `pages` collection.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../docs/screenshots/home-dark.png">
  <img alt="The core template's home page: the site title Kit and a list with one seeded entry, Seeded home page" src="../docs/screenshots/home-light.png">
</picture>

## Setup gate

Opening `/_emdash/admin/setup` without the token stops at a form:

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../docs/screenshots/setup-gate-dark.png">
  <img alt="The setup gate: a heading Enter the setup token, a note that setup needs the SETUP_TOKEN secret, a password field and a Continue button" src="../docs/screenshots/setup-gate-light.png">
</picture>

With the right token (`/_emdash/admin/setup?setup_token=<value>`), the gate sets a cookie and redirects to EmDash's own setup wizard:

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../docs/screenshots/emdash-setup-dark.png">
  <img alt="EmDash's setup wizard, step one of three: site title Kit, tagline A starter kit, and a choice between sample content, an empty site, or importing an existing EmDash site" src="../docs/screenshots/emdash-setup-light.png">
</picture>

The full set of gate responses is in [docs/architecture.md](../docs/architecture.md#setup-gate).

> [!TIP]
> `bun run docs:screenshots` recaptures these images. See the header of [`scripts/screenshots.ts`](../scripts/screenshots.ts).
