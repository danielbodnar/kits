# Design

## Context

See proposal.md for why. The sources are the demos in `danielbodnar/ui-kits` (`demos/`, `design-systems/`), each a single static page or a set of static pages. Distribution has three fixed constraints:

- The Deploy to Cloudflare button accepts a repository or a subdirectory, but the subdirectory must be fully self-contained, and the repository must be public.
- `bun create` accepts only a whole GitHub repository (`owner/repo`) or an npm `create-*` package.
- `create-cloudflare` fetches templates with degit, so it accepts `owner/repo/sub/dir`.

So every kit must exist as a self-contained folder in the source monorepo (for the button and C3) and as its own repository (for `bun create`).

## Goals / Non-Goals

**Goals:**

- One shared core, written once, behind twenty-six UI layers.
- Each generated template reads like a hand-written app: no generator runtime, no hidden indirection.
- The oat kit proves the whole pipeline before the rest are built.

**Non-Goals:**

- Publishing the templates to npm or to Cloudflare's own template gallery. (The create CLI is published; see Log, 2026-12-05.)
- Multi-tenant hosting of the kits; each deploy is one product for one owner.
- Billing integration with a payment provider. The billing pages run on seeded plan data, with a single adapter interface for adding Stripe or another provider later.

## Decisions

### Repository layout

```
appx-sh/kits
├── cli/                     templates CLI (fork of cloudflare/templates/cli, MIT, ported to Bun)
├── core/                    shared source copied into every template
│   ├── worker/              Hono API, MCP server, auth, rate limits, entry wrapper
│   ├── db/                  Drizzle schema and D1 migrations (auth, app data)
│   ├── cms/                 EmDash collections, seed content shared by all kits
│   ├── docs/                Diátaxis content shared by all kits
│   ├── cli-client/          the kit's end-user CLI (usage spec + Bun source)
│   ├── themes/              token contract, palette definitions, scheme script
│   └── tests/               unit, Workers-runtime and Playwright tests
├── kits/<kit>/              UI layer: kit.json, Astro layouts and components, theme adapter, kit-specific seed
├── templates/<kit>-template/  generated output, committed
├── openspec/
└── .github/workflows/       check.yml
```

- Generated templates are committed, as in `cloudflare/templates`. The button and C3 read them straight from the monorepo, and CI fails when they're stale. Alternatives: generate only at mirror time, which breaks the button and C3 for monorepo URLs; or `bun add github:appx-sh/kit-core`, which puts a second repository in every install and every deploy.
- `generate` is a plain copy plus a small manifest merge (`package.json`, `wrangler.jsonc`, `astro.config.mjs` integrations). There is no templating language, so the output stays readable.

### Inside one template

- **Framework:** one Astro 7 project with `@astrojs/cloudflare` and EmDash 1.7, deployed as one Worker with static assets.
- **Entry point:** `src/worker.ts` sends `/api/*`, `/mcp` and `/.well-known/oauth-*` to a Hono app and everything else to the Astro and EmDash handler. A single Worker keeps one hostname, one deploy button and one set of bindings.
- **Bindings:**
  - one D1 database (`DB`): EmDash tables, plus auth and app tables under an `app_` prefix;
  - one R2 bucket (`MEDIA`);
  - one KV namespace (`SESSION`, for Astro sessions);
  - one Durable Object class for rate limiting.

  All of these are auto-provisioned by the button. Vectorize and Workers AI are left out of the templates; the AI assistant stays an optional how-to guide. Vectorize isn't on the button's auto-provision list, and leaving it out keeps a fresh deploy free.
- **UI per framework**, through Astro islands:

  | Rendering | Kits |
  | --- | --- |
  | Web components or plain HTML/CSS in `.astro` files | oat, oat-a2ui, basecoat, lyra, ranui, ui-sdk, nvidia-elements, threeui, zag-js (vanilla machines), openbridge, and the ten dashboard designs |
  | `@astrojs/vue` | reka-ui, inspira-ui |
  | `@astrojs/svelte` | skeleton |
  | `@astrojs/react` | chakra-ui, radix-ui |
  | Custom island bridge (compiled Marko mounted into a custom element) | marko |

  React stays limited to the two kits that are React libraries.
- **Dashboard designs:** each original dashboard's HTML and CSS (MIT, `mmrahmanbappi/100-free-admin-dashboards`) is ported into Astro layouts. The kit keeps its domain pages and gains the common ones. Chart.js stays as their chart library.

### Auth

- Better Auth 1.7 with the Drizzle adapter on D1.
- Plugins: two-factor, organization, device-authorization (CLI login), open-api, plus `@better-auth/api-key` and `@better-auth/oauth-provider` (the OAuth server for MCP clients). This gives one identity system for the browser, the CLI and MCP.
- Alternative considered: `@cloudflare/workers-oauth-provider` for MCP. It would mean a second token store and consent flow to keep in step with Better Auth.
- Email goes out through the Cloudflare Email Service `send_email` binding when `EMAIL_FROM` is set. Without it, dev logs the links and production disables the flows that need email (see kit-auth).
- CMS admins keep EmDash's own auth. The first-admin setup is gated by a `SETUP_TOKEN` secret, checked in the entry Worker until an admin exists. A deployed EmDash with an unclaimed setup page can be taken over by whoever opens it first.

### API, CLI, MCP

- **API:** Hono with `@hono/zod-openapi`. Zod schemas validate requests and produce `/api/v1/openapi.json`.
- **CLI:**
  - a Bun program whose commands are described in a `usage` (KDL) spec, which generates its help, completions and reference docs;
  - `bun build --compile` produces the single executable;
  - login uses the device-authorization flow.
- **MCP:**
  - the Agents SDK's stateless MCP handler on `/mcp`, built for the 2026-07-28 spec;
  - tools are generated from the same Zod schemas as the API routes, with destructive hints on delete and revoke tools;
  - bearer tokens are verified against Better Auth's OAuth provider.

### Docs

- EmDash collection `docs` with a required `kind` field (`tutorial`, `how-to`, `reference`, `explanation`). Shared content comes from `core/docs` and kit-specific pages from `kits/<kit>/docs`.
- Generated references render at request time:
  - the API reference from the live OpenAPI document;
  - the MCP reference from the tool list;
  - the CLI reference from the usage spec, at build time.

  They can't drift from the code.
- Search uses EmDash's built-in full-text index (its FTS tables). Pagefind can't index server-rendered pages.
- The Tokenwise kit keeps its Starlight docs design, ported to EmDash-backed pages, so every kit has the same content model.

### Themes

- One token contract in `core/themes`: semantic custom properties (`--surface`, `--text`, `--accent`, `--chart-1..6`, …).
- Each kit's adapter maps these onto the library's native mechanism (Skeleton theme variables, Chakra tokens, `--oat-*`, Radix colour scales, and so on).
- `<html data-theme="light|dark" data-palette="...">` is set by an inline head script from storage or the system preference, before first paint.
- Four palettes per kit at minimum. A CI check computes WCAG contrast for every token pair in every palette.
- Layout follows the fluid rules: auto-fit grids, `clamp()`, container queries, no width cap.

### Seeding and first boot

- The deploy command is `wrangler d1 migrations apply DB --remote && wrangler deploy`. The button and Workers Builds both run it, so auth and app tables exist before the first request.
- EmDash content is seeded by EmDash's own first-boot seeding from `seed/seed.json` (see Risks).

### CI/CD

- **Source monorepo:**
  - `check.yml`: lint, a stale-output check, tests, and a matrix build of changed templates;
  - mirroring runs from a maintainer machine with `bun run mirror` (see Log, 2026-12-05).
- **Each template:**
  - its own `.github/workflows/check.yml` (types, oxlint, Biome format, `bun test`, Vitest in workerd, build);
  - Workers Builds for production and previews;
  - a Playwright smoke test against the preview URL.
- Lockfile: `bun.lock` only. Workers Builds detects it and installs with Bun. The forked lint rule that demands `package-lock.json` is changed to demand `bun.lock`.
- Changesets in the source monorepo, one changeset per template change, so each mirrored repo gets a changelog.

### Worker settings

Every template's `wrangler.jsonc` includes:

- observability with logs, invocation logs, traces and issues;
- `logpush: true`;
- `upload_source_maps: true`;
- Smart placement and Workers Cache, in production and in `previews`;
- a compatibility date from the latest workerd release (2026-12-03 at the time of writing);
- `nodejs_compat`.

The forked lint enforces all of it.

### Build order

1. The CLI fork, then the core and oat end to end, verified on all four paths: `bun create`, C3, the button, and Workers Builds.
2. Review with the owner.
3. The remaining twenty-five kits in batches of about five, run as parallel agents, each batch verified by the same smoke test before the next.

## Risks / Trade-offs

- [EmDash first-boot seeding applied the schema and menus but not entries in the `ui-kits` deploy] → spike it first. If auto-seed can't include entries, generate a D1 migration from the seed after EmDash's own schema migration, keyed by collection slug rather than id.
- [Composing EmDash's Worker entry with a Hono app in one Worker is unproven] → spike in the oat kit before anything else. Fallback: run the Hono app as Astro API routes under `src/pages/api/[...path].ts`.
- [Twenty-six templates multiply maintenance] → everything not visual lives in `core/` and is copied, not forked. Kit folders hold only UI and seed copy.
- [Better Auth and EmDash both write to the same D1] → separate table prefixes, and migrations owned by each side. Tests run both on one database.
- [Marko has no Astro integration] → custom island bridge. If it proves fragile, the Marko kit renders its app pages as Marko client islands inside Astro-rendered shells.
- [Email needs a verified sending domain] → flows degrade as specified in kit-auth, and the docs carry a how-to for setting up Email Service.
- [Packages scoring under 90 on Socket] → scored before install and reported. EmDash, Cloudflare, typescript, svelte and Skeleton have standing approval.
- [React in two kits] → confined to `kits/chakra-ui` and `kits/radix-ui`. No React in `core/`.

## Migration Plan

Nothing to migrate: these are new repositories. The `danielbodnar/ui-kits` demo site stays as it is. A later change can point its demos at the kits' live demos.

## Open Questions

- Custom domain for the live demos (`*.appx.sh` or other). Until decided, demos run on `workers.dev` under BitBuilder Cloud.

## Log

- 2026-12-05 [changed] No `MIRROR_TOKEN` and no mirror workflow in CI. Deploys use Workers Builds linked to each repository, with Bun commands (build `bun install --frozen-lockfile && bun run build`, deploy `bun run deploy`, preview `bun run preview:deploy`), configured through the Builds API the same way the dashboard does it. Mirroring runs from a maintainer machine with the maintainer's `gh` login (`bun run mirror`). The owner links repositories from the dashboard as usual; the API path exists so the tooling can do it too.
- 2026-12-05 [changed] The ui-sdk kit pairs vercel-labs/ui with A2UI: an A2UI renderer whose catalog components are built on UI SDK behaviours, plus the `@ui-sdk/core/agent` bridge so agents can operate what they generated. The oat-a2ui kit keeps its own renderer.
- 2026-12-05 [done] Spike 2.1: `core/template/src/worker.ts` subclasses `EmDashWorker` and sends `/api/*`, `/mcp` and `/.well-known/oauth-*` to Hono; everything else goes to `super.fetch`. Under `wrangler dev`, `/api/v1/health` returned 200 after a D1 query, and `/_emdash/admin` returned EmDash's setup redirect. The Astro-routes fallback isn't needed.
- 2026-12-05 [done] Spike 2.2: EmDash's first boot seeds collections, menus and settings, but entries only arrive through its setup wizard (`includeContent`). `src/middleware.ts` runs after EmDash's middleware and calls `applySeed` from `emdash/seed` with `includeContent: true` and `onConflict: "skip"` on the first request, then sets the `appx:content_seeded` option. `locals.emdash` has no `db` on public pages, so it uses `getDb` from `emdash/runtime`. Checked on a fresh local D1: seeded entries render on the first page load. The D1-migration fallback isn't needed.
- 2026-12-05 [done] Spike 2.3: Better Auth 1.7.29 with the Drizzle adapter on the shared D1. Tables are `app_user`, `app_session`, `app_account` and `app_verification`, with `modelName` mapped and the Drizzle schema keyed by model name. Wrangler applies the SQL in `migrations/0001_auth.sql`, and EmDash runs its own migrations at runtime. On one fresh database, sign-up and sign-in returned 200, EmDash seeded and served its admin, and both table sets exist (4 `app_`, 59 `_emdash`).
- 2026-12-05 [done] Spike 2.4: `src/setup-gate.ts` runs in the entry Worker. `/_emdash/admin/setup?setup_token=<token>` sets an HttpOnly cookie scoped to `/_emdash`, and every setup API call except `status` needs that cookie. With no `SETUP_TOKEN`, setup is allowed from loopback hosts only. Verified: page without token 401, wrong token 403, API without cookie 403, correct token 303 and then setup POST 200.
- 2026-12-05 [changed] EmDash 1.7 declares `@astrojs/react`, `react` and `react-dom` as peers because its admin is a React app. So every template ships React for the admin only. Site pages stay React-free except in the chakra-ui and radix-ui kits.
- 2026-12-05 [changed] Development happens in `danielbodnar/kits` (public), so the repo picks up the Copilot and Socket integrations on that account. It moves to `appx-sh/kits` when the kits are ready to publish. Template mirrors go to `danielbodnar/<kit>-template` until then. The local checkout stays at `/workspaces/code/github.com/appx-sh/kits`, its final home.
- 2026-12-05 [changed] Users get a create CLI in the style of `create-cloudflare`: pick a kit, palette and integrations, then scaffold. It replaces the templates CLI as the user-facing tool. The port of `cloudflare/templates/cli` in `cli/` was finished (31 tests passing) before this decision; whether its generate, mirror and builds commands stay as the monorepo's upkeep tooling is open (see Open Questions).
- 2026-12-05 [changed] Lint and format run through the repo scripts, `bun lint` and `bun format`, in the monorepo and in every template. Templates ship both scripts.
- 2026-12-05 [todo] Claude access to the kits (a skill per kit, `DESIGN.md` per kit, the repo through Claude's GitHub connector, and a remote MCP server with in-chat UI that delivers the skills) is planned in a separate change, `kits-claude-access`.
- 2026-12-05 [changed] One CLI, not two. `cli/` becomes `create-appx-kit`. Its default command scaffolds a kit for a user by composing core, kit and the chosen palette and integrations, using the same code as `generate`. Maintainer commands (`generate --check`, `mirror`, `builds connect`, `lint`) stay as subcommands of the same package, and each module is importable on its own. The live-demo and preview commands from the Cloudflare port are dropped where Workers Builds already covers them. Distribution: published to npm with provenance from CI (`bun create appx-kit`, `npm create appx-kit`), and runnable from GitHub (`bunx github:danielbodnar/kits`) through a `bin` on the repo root. Publishing `create-appx-kit` to npm is no longer a non-goal; the templates themselves still aren't published.
