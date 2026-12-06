# Tasks

## 1. Repository and tooling

- [ ] 1.1 Create `danielbodnar/kits` (public) with `gh repo create` (moves to `appx-sh/kits` later), add README, MIT licence, `AGENTS.md`, Bun workspaces root, oxlint, Biome and Changesets; verify `bun install` and `bunx changeset status` succeed
- [x] 1.2 Fork `cloudflare/templates/cli` into `cli/` with its MIT notice, port it to Bun, and keep lint, lockfile, deploy button, preview and live-demo commands; verify `bun cli/src/index.ts --help` lists them and its tests pass under `bun test`
- [x] 1.3 Change the lint rules to the house Worker settings and `bun.lock`; verify a fixture template with missing settings is reported and fixed by `lint --fix`
- [x] 1.4 Add the `generate` command (core copy plus manifest merge) with a test fixture; verify regenerating twice yields no diff
- [x] 1.5 Add the `mirror` command (uses the local `gh` login, creates the repo if missing) with a dry-run mode; verify the dry run lists the files it would push
- [ ] 1.7 Add a `builds` command that connects a template repository to Workers Builds with Bun build, deploy and preview commands and build cache on; verify it against the oat live demo in 4.3
- [ ] 1.6 Score every planned dependency with Socket and record the results in `docs/dependencies.md`; verify no package under 90 is installed without the owner's approval
- [ ] 1.8 Create CLI in the style of `create-cloudflare` (kit, palette, integrations); verify it scaffolds a working oat app from a clean directory

## 2. Spikes (oat)

- [x] 2.1 Compose the EmDash Worker entry with a Hono app in one Worker; verify `/api/v1/health` and `/_emdash/admin` both answer from `wrangler dev`
- [x] 2.2 Seed EmDash entries on first boot of an empty D1; verify landing, docs and blog render seed content with no manual step
- [x] 2.3 Run Better Auth with the Drizzle adapter on the same D1 as EmDash; verify sign-up works and EmDash still migrates cleanly
- [x] 2.4 Gate EmDash's admin setup with `SETUP_TOKEN`; verify setup without the token is refused and with it succeeds

## 3. Core

- [ ] 3.1 Database schema and migrations for auth and app data; verify migrations apply to a fresh local D1 and the schema test passes
- [ ] 3.2 Auth flows (sign up, sign in, verification, recovery, sessions, two-factor, API keys, rate limits, email adapter); verify each kit-auth scenario with Workers-runtime tests
- [ ] 3.3 API under `/api/v1` with OpenAPI; verify each kit-api scenario with tests and that `/api/v1/openapi.json` validates as OpenAPI 3.1
- [ ] 3.4 MCP server with OAuth via Better Auth; verify each kit-mcp scenario with an MCP client test
- [ ] 3.5 End-user CLI with usage spec, device login, completions and `--json`; verify each kit-cli scenario with CLI tests against `wrangler dev`
- [ ] 3.6 Theme token contract, palettes, scheme script and contrast check; verify the contrast check passes for every palette and fails on a deliberately bad one
- [ ] 3.7 CMS collections and shared seed content; verify a fresh database shows every collection populated
- [ ] 3.8 Shared Diátaxis docs (getting-started tutorial, how-to per feature, explanation pages) plus generated API, CLI and MCP references; verify the tutorial runs as written on a clean checkout
- [ ] 3.9 Template CI (`check.yml`), Workers Builds config, Playwright smoke test; verify the smoke test passes against `wrangler dev`

## 4. Reference kit: oat

- [ ] 4.1 Oat UI layer: layouts, landing with 5 header variants, all app pages, auth pages, docs and blog layouts, theme adapter; verify every page passes the smoke test in light and dark and every palette
- [ ] 4.2 Generate `templates/oat-template`; verify `templates lint` and `validate-d2c-buttons` pass
- [ ] 4.3 Quote the Cloudflare cost of the live demo and get approval; then deploy it to BitBuilder Cloud and verify the smoke test passes against the live URL
- [ ] 4.4 Mirror to `appx-sh/oat-template`; verify `bun create appx-sh/oat-template` and `npm create cloudflare -- --template appx-sh/kits/templates/oat-template` both produce a working app
- [ ] 4.5 Verify the Deploy to Cloudflare button on a fresh account path, and Workers Builds previews on a test pull request
- [ ] 4.6 Owner review of the oat kit; record decisions in this change before fanning out

## 5. Remaining kits

- [ ] 5.1 Component kits, plain HTML and web components: oat-a2ui, basecoat, lyra, ranui, ui-sdk, nvidia-elements, threeui, zag-js, openbridge; verify each with lint, smoke test and button validation
- [ ] 5.2 Component kits on framework islands: reka-ui and inspira-ui (Vue), skeleton (Svelte), chakra-ui and radix-ui (React), marko (custom bridge); verify each the same way
- [ ] 5.3 Dashboard designs: pulse, tender, signal, rapport, assist, mailroom, endpoint, tokenwise, uptimer, verdict, each with its original domain pages; verify each the same way plus a check that its domain pages exist
- [ ] 5.4 Mirror all kits and deploy their live demos (after a cost quote); verify `bun create` and the smoke test for every kit

## 6. Integration

- [ ] 6.1 Source monorepo CI (`check.yml`) green on a pull request that touches `core/`; verify all 26 templates regenerate and their checks pass
- [ ] 6.2 Index page in the monorepo README listing every kit with its live demo, Deploy button and `bun create` command; verify the button validation passes for all entries

## Workflow follow-up

- Archive the change after the owner signs off on all 26 kits.
- Link the kits from the `danielbodnar/ui-kits` atlas.
