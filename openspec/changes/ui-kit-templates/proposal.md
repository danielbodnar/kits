# Proposal

## Why

The UI kit review in `danielbodnar/ui-kits` produced one demo per kit, but a demo isn't something you can start a product from. Each kit should ship as a full starter: marketing site, SaaS app, auth, API, CLI, MCP server, docs and CMS, deployable to Cloudflare in one step and installable with `bun create`.

## What Changes

- New source monorepo `appx-sh/kits`, modelled on `cloudflare/templates`: a shared core plus one UI layer per kit, generated into self-contained `templates/<kit>-template` folders.
- Twenty-six kit templates, one for every UI kit and design demoed in `danielbodnar/ui-kits` (the atlas of candidates is out of scope):
  - Component kits (15): oat, oat-a2ui, basecoat, lyra, ranui, ui-sdk, nvidia-elements, chakra-ui, threeui, radix-ui, reka-ui, marko, inspira-ui, skeleton, zag-js.
  - Dashboard design systems from the SaaS launch kit (10): pulse, tender, signal, rapport, assist, mailroom, endpoint, tokenwise, uptimer, verdict.
  - Design systems (1): openbridge.
- Every other demo is folded into the kit it was built on: the Endpoint, Pulse, Tokenwise and Uptimer landing pages, the EmDash docs and blog, the Starlight docs, the data grids, and the assistant panel.
- Every template has the same feature set:
  - a landing page with 3 to 5 header variants;
  - the SaaS app with all its sub-pages;
  - Better Auth: sign up, sign in, sign out, password recovery, email verification, sessions and API keys;
  - a REST API with OpenAPI, a CLI and an MCP server;
  - Diátaxis docs (tutorials, how-to guides, reference, explanation);
  - light and dark themes with several colour palettes;
  - EmDash CMS for content;
  - Cloudflare deployment with CI/CD.
- Each template is mirrored to its own public repo `appx-sh/<kit>-template`, so it works with `bun create appx-sh/<kit>-template`, the Deploy to Cloudflare button, `npm create cloudflare -- --template`, and Workers Builds connected to the repo.
- A templates CLI forked from `cloudflare/templates/cli` (MIT): lint, lockfiles, deploy button validation, preview and live demos, plus new `generate` and `mirror` commands.
- One reference kit (oat) is built and verified end to end before the other twenty-five.

## Capabilities

### New Capabilities

- `template-distribution`: how a kit is obtained and deployed (bun create, C3, Deploy button, Workers Builds) and what it needs from the user.
- `template-tooling`: the templates CLI that generates, lints, validates and mirrors the templates.
- `kit-landing`: the marketing landing page and its header variants.
- `kit-saas-app`: the signed-in SaaS application and its pages.
- `kit-auth`: account and session flows.
- `kit-api`: the HTTP API and its OpenAPI description.
- `kit-cli`: the command-line client.
- `kit-mcp`: the MCP server.
- `kit-docs`: the Diátaxis documentation set.
- `kit-theming`: colour schemes and palettes.
- `kit-cms`: EmDash content management.
- `kit-ci`: checks, preview deployments and production deploys.

### Modified Capabilities

None.

## Impact

- New repos: `appx-sh/kits` (public) and twenty-six `appx-sh/<kit>-template` (public).
- New Cloudflare resources per live demo on the BitBuilder Cloud account: one Worker, D1, R2, KV each. Costs are quoted before creating them.
- New dependencies, each scored with Socket before install: Better Auth, Hono OpenAPI tooling, Agents SDK MCP, EmDash, Astro integrations per framework.
- Mirroring uses the maintainer's own `gh` login; no token is stored in CI.
