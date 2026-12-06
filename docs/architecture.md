# Architecture

Every kit is one Astro project deployed as one Cloudflare Worker. This page covers three things:

1. [Request flow](#request-flow): how one Worker serves the API, the CMS and the site.
2. [Generate pipeline](#generate-pipeline): how core and a kit become a template, and how that template reaches users.
3. [D1 table ownership](#d1-table-ownership): who creates which tables in the shared database.

The reasoning behind each decision is in [openspec/changes/ui-kit-templates/design.md](../openspec/changes/ui-kit-templates/design.md). The code described here is in [`core/template`](../core/template/), with a tour in [core/README.md](../core/README.md).

## Request flow

![Request flow through the one Worker: API, MCP and OAuth paths go to Hono and Better Auth; everything else passes the setup gate to EmDashWorker and its seeding middleware; both write to one D1 database](diagrams/request-flow.svg)

[`src/worker.ts`](../core/template/src/worker.ts) subclasses `EmDashWorker` and overrides `fetch`. One regular expression decides where a request goes:

| Path                   | Handler                                                                                   | Notes                                                                                         |
| ---------------------- | ----------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `/api`, `/api/*`       | Hono app in [`src/api/app.ts`](../core/template/src/api/app.ts)                           | `basePath("/api")`. Unknown paths answer `404 {"error":"not_found"}`.                         |
| `/api/auth/*`          | Better Auth, built per request in [`src/auth/auth.ts`](../core/template/src/auth/auth.ts) | `GET` and `POST`. Email and password sign-up and sign-in.                                     |
| `/api/v1/health`       | Hono                                                                                      | Runs `select 1` on D1 and answers `{"status":"ok"}`.                                          |
| `/mcp`, `/mcp/*`       | Hono                                                                                      | Reserved for the MCP server (spec `kit-mcp`). No route in `core/template`, so it answers 404. |
| `/.well-known/oauth-*` | Hono                                                                                      | Reserved for OAuth discovery (spec `kit-auth`). Same 404.                                     |
| everything else        | setup gate, then `super.fetch`                                                            | Astro pages, EmDash's admin and API, static assets.                                           |

Keeping both handlers in one Worker gives one hostname, one deploy button and one set of bindings. `EmDashWorker` still runs its own scheduled work: the `* * * * *` cron in `wrangler.jsonc` drives scheduled publishing, and it purges Workers Cache when content changes.

### Setup gate

A fresh EmDash deploy has an unclaimed setup page. Whoever opens it first becomes the site's administrator. [`src/setup-gate.ts`](../core/template/src/setup-gate.ts) closes that gap with the `SETUP_TOKEN` secret:

| Request                                               | `SETUP_TOKEN` set | Response                                                  |
| ----------------------------------------------------- | ----------------- | --------------------------------------------------------- |
| `/_emdash/admin/setup` with no token                  | yes               | `401`, a form asking for the token                        |
| `/_emdash/admin/setup?setup_token=<wrong>`            | yes               | `403`, the form with an error                             |
| `/_emdash/admin/setup?setup_token=<right>`            | yes               | `303` back to the setup page, with an `appx_setup` cookie |
| `/_emdash/api/setup/*` without the cookie             | yes               | `403 {"error":{"code":"SETUP_TOKEN_REQUIRED"}}`           |
| `/_emdash/api/setup/status`                           | either            | passes through                                            |
| any setup path on `localhost`, `127.0.0.1` or `[::1]` | no                | passes through                                            |
| any setup path on any other host                      | no                | `403`, "Setup is disabled"                                |

The cookie is `HttpOnly`, `SameSite=Strict`, scoped to `/_emdash`, lasts an hour, and is `Secure` over HTTPS. Tokens are compared in constant time. Once an admin exists, EmDash refuses further setup calls on its own.

> [!IMPORTANT]
> Set the secret before the first deploy is public: `bunx wrangler secret put SETUP_TOKEN`. Then open `/_emdash/admin/setup?setup_token=<value>` once.

Screenshots of the form and of EmDash's setup page after it are in [core/README.md](../core/README.md#setup-gate).

### First-request seeding

EmDash's first boot creates collections, menus and settings from `seed/seed.json`, but leaves entries to its setup wizard. [`src/middleware.ts`](../core/template/src/middleware.ts) runs after EmDash's middleware and fills the gap:

1. It checks the `options` table for `appx:content_seeded`.
2. If that's missing, it loads and validates the seed and calls `applySeed` with `includeContent: true` and `onConflict: "skip"`.
3. It writes the option, so later requests skip straight to the page.

`onConflict: "skip"` makes the seed idempotent, so two first requests at once are safe.

### Bindings

| Binding   | Type          | Used by                               |
| --------- | ------------- | ------------------------------------- |
| `DB`      | D1            | EmDash, Better Auth, the health check |
| `MEDIA`   | R2            | EmDash media storage                  |
| `SESSION` | KV            | Astro sessions                        |
| `ASSETS`  | static assets | `dist/client`, built by Astro         |

The deploy button provisions all of them. The deploy command, `wrangler d1 migrations apply DB --remote && wrangler deploy`, creates the auth tables before the first request.

## Generate pipeline

![Generate pipeline: core/template and kits/<kit> are merged by bun run generate into templates/<kit>-template, which the Deploy button and C3 read directly; bun run mirror pushes it to <owner>/<kit>-template, which bun create and Workers Builds use](diagrams/generate-pipeline.svg)

`bun run generate` builds `templates/<kit>-template` in three steps:

1. Copy `core/template/**`.
2. Copy `kits/<kit>/template/**` over it. Kit files win.
3. Deep-merge `package.json` and `wrangler.jsonc` from core and kit, and take the name and description from `kits/<kit>/kit.json`.

There's no templating language, so a generated template reads like a hand-written app. The output is committed. CI runs `generate --check` and fails when it's stale. [cli/README.md](../cli/README.md#generate) has the merge rules.

Each install path needs the template in a different place:

| Path                        | Reads from                                    | Why                                                                                                        |
| --------------------------- | --------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Deploy to Cloudflare button | `templates/<kit>-template` in this repository | The button takes a subdirectory URL, as long as the folder is self-contained and the repository is public. |
| `create-cloudflare` (C3)    | `templates/<kit>-template`                    | C3 fetches with degit, which accepts `owner/repo/sub/dir`.                                                 |
| `bun create`                | `<owner>/<kit>-template`                      | `bun create` only takes a whole repository.                                                                |
| Workers Builds              | `<owner>/<kit>-template`                      | Each mirror is linked to its Worker for production and preview builds.                                     |

`bun run mirror` pushes each template to its own repository with the maintainer's `gh` login. It never force-pushes. `cli builds connect` links a mirror to its Worker through the Workers Builds API.

<details>
<summary>Settings every generated <code>wrangler.jsonc</code> must have</summary>

`bun run lint:templates` enforces these:

- `observability` with logs, invocation logs, traces and issues on;
- `logpush: true` and `upload_source_maps: true`;
- Smart placement and Workers Cache, repeated under `previews`;
- `nodejs_compat`;
- a `compatibility_date` taken from the latest `workerd` release.

</details>

## D1 table ownership

![D1 table ownership: Better Auth's app_user, app_session, app_account and app_verification are migrated by wrangler from migrations/_.sql before deploy; EmDash's *emdash*_ tables, ec_<collection> tables and shared tables such as options, users and media are migrated by EmDash at runtime](diagrams/d1-ownership.svg)

Two systems share one D1 database. Each owns its tables and its migrations, and neither writes to the other's.

| Owner       | Tables                                                                                                                                                            | Created by                                                                                                                       |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Better Auth | `app_user`, `app_session`, `app_account`, `app_verification`                                                                                                      | [`migrations/0001_auth.sql`](../core/template/migrations/0001_auth.sql), applied by `wrangler d1 migrations apply` before deploy |
| EmDash      | `_emdash_*`, `ec_<collection>` (one per collection, such as `ec_pages`), and `options`, `users`, `media`, `revisions`, `taxonomies`, `credentials` and a few more | EmDash's own migrations, at runtime on the first request                                                                         |
| Wrangler    | `d1_migrations`                                                                                                                                                   | Wrangler, to record which SQL files ran                                                                                          |

EmDash uses unprefixed names such as `users` and `credentials` for its own accounts. Better Auth's defaults (`user`, `session`, `account`) sit right next to those and are easy to mix up, so every Better Auth table gets the `app_` prefix. [`src/auth/auth.ts`](../core/template/src/auth/auth.ts) maps each model with `modelName`, and the Drizzle schema in [`src/auth/schema.ts`](../core/template/src/auth/schema.ts) is keyed by those names.

> [!WARNING]
> EmDash also has a `users` table. It holds CMS admins, not app users. App sign-up writes to `app_user` only.
