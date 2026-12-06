# Templates CLI

Generates, checks and publishes the kit templates in `templates/<kit>-template`.
Run it from the repository root with Bun:

```sh
bun cli/src/index.ts --help
bun cli/src/index.ts help <command>
```

| Command                                                                 | What it does                                                                                                                    |
| ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `lint [path] [--fix]`                                                   | Checks each template against the [lint rules](#lint-rules). `--fix` corrects what it can.                                       |
| `validate-d2c-buttons [path] [--owner]`                                 | Checks each README's Deploy to Cloudflare button points at `<owner>/<kit>-template`.                                            |
| `validate-live-demo-links [path] --subdomain <sub>`                     | Checks `https://<kit>-template.<sub>.workers.dev` answers 200. `WORKERS_SUBDOMAIN` also works.                                  |
| `preview [path] [--dry-run] [--pr <n>]`                                 | Installs, builds and runs `bun run preview:deploy` in each template. `--pr` comments the result with `gh`.                      |
| `deploy-live-demos [path] [--dry-run]`                                  | Installs, builds and runs `bun run deploy` in each template.                                                                    |
| `generate [kit...] [--check] [--root]`                                  | Writes `templates/<kit>-template` from `core/` and `kits/<kit>/` ([details](#generate)). `--check` exits 1 listing stale files. |
| `mirror [kit...] [--dry-run] [--owner] [--root]`                        | Pushes each template to `<owner>/<kit>-template` with the local `gh` login ([details](#mirror)).                                |
| `builds connect <kit> [--dry-run] [--owner] [--worker] [--build-token]` | Connects `<owner>/<kit>-template` to its Worker with Workers Builds ([details](#builds-connect)).                               |

`[path]` defaults to `templates`. It can be the folder of templates or a single
`*-template` folder.

## Lint rules

`wrangler.jsonc`:

- `name` equals the package.json `name`.
- `compatibility_date` equals the date of the latest `workerd` release on npm
  (`1.YYYYMMDD.N` becomes `YYYY-MM-DD`). Set `TARGET_COMPATIBILITY_DATE` to override it.
- `compatibility_flags` includes `nodejs_compat`.
- `observability` has `enabled`, `logs.enabled`, `logs.invocation_logs`, `traces.enabled`
  and `issues.enabled` all true.
- `logpush` and `upload_source_maps` are true.
- `placement.mode` is `"smart"` and `cache.enabled` is true, and `previews` repeats both.
- `wrangler.toml` and `wrangler.json` are converted to `wrangler.jsonc` by `--fix`.

`--fix` edits `wrangler.jsonc` as text: it changes or inserts only the values that are
wrong, so comments and layout elsewhere stay as they were.

`package.json`:

- `name` ends in `-template` (`--fix` sets it to the folder name).
- `description` is set.
- `private` is true (`--fix` sets it).
- `scripts` has `dev`, `build`, `deploy` and `preview:deploy`.
- Every secret in `.dev.vars.example` has `cloudflare.bindings.<NAME>.description`.

Other files:

- `bun.lock` exists, and there's no `package-lock.json`, `pnpm-lock.yaml` or `yarn.lock`.
  `--fix` removes the others when `bun.lock` is there.
- `README.md` has `<!-- dash-content-start -->` and `<!-- dash-content-end -->`, and a
  Deploy to Cloudflare button pointing at
  `https://deploy.workers.cloudflare.com/?url=https://github.com/appx-sh/<kit>-template`.
  `--fix` adds or corrects the button, and writes a placeholder README when there's none.
- `.gitignore` lists `node_modules` and `.wrangler` (`--fix` adds them).

## generate

| Source                                              | Goes to                                                       |
| --------------------------------------------------- | ------------------------------------------------------------- |
| `core/template/**`                                  | the template root                                             |
| `kits/<kit>/template/**`                            | over it; kit files win                                        |
| `core/package.json` + `kits/<kit>/package.json`     | `package.json`                                                |
| `core/wrangler.jsonc` + `kits/<kit>/wrangler.jsonc` | `wrangler.jsonc`                                              |
| `kits/<kit>/kit.json`                               | `name` (`<name>-template`), `description`, `cloudflare.label` |

Manifests are deep-merged with the kit winning. Objects merge key by key, arrays of
strings, numbers or booleans are unioned, and any other array is replaced by the kit's.
Dependency maps are sorted by name. The merged manifests are written as plain JSON, so
comments in the source `wrangler.jsonc` files don't carry over.

`kit.json` holds `{ name, label, description, framework, integrations[], palettes[], headers[] }`,
and `name` must match the kit's folder.

Files in the output that the sources no longer produce are removed. `node_modules`,
`.wrangler`, `dist`, `.astro`, `bun.lock` and `.dev.vars` are never written or removed.
Running `generate` twice produces no changes.

## mirror

1. Creates `<owner>/<kit>-template` as a public repository if it doesn't exist.
2. Clones it into `.tmp/mirror/<kit>` and checks out `main` from `origin/main`.
3. Copies the template in with `rsync --delete`, leaving out `node_modules`, `.wrangler`,
   `dist`, `.git`, `.astro`, `.dev.vars` and `.env`.
4. Commits `Mirror templates/<kit>-template from <owner>/kits@<sha>` on top of `main`
   and pushes. Nothing is force-pushed.

> [!NOTE]
> It uses the local `gh` login. No token is read from files or the environment.

`--dry-run` prints the files and commit message and does nothing remote.

## builds connect

Connects the repository to the Worker named `<kit>-template` (or `--worker`) through the
[Workers Builds API](https://developers.cloudflare.com/workers/ci-cd/builds/api-reference/):

| Branch               | Build command                                    | Deploy command           |
| -------------------- | ------------------------------------------------ | ------------------------ |
| `main`               | `bun install --frozen-lockfile && bun run build` | `bun run deploy`         |
| any other (Previews) | same                                             | `bun run preview:deploy` |

Build caching is on and the root directory is `/` for both.

Requests:

1. `GET /accounts/{account_id}/workers/scripts` to find the Worker's `tag`.
2. `GET /accounts/{account_id}/builds/tokens` for a `build_token_uuid`, unless `--build-token` is given.
3. `gh api users/<owner>` and `gh api repos/<owner>/<repo>` for the GitHub ids.
4. `GET /accounts/{account_id}/builds/workers/{tag}`, then `PATCH` the same path if a
   configuration exists, or `POST /accounts/{account_id}/builds/workers` if not.

It reads `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` from the environment.
`--dry-run` prints the requests and calls nothing.

> [!IMPORTANT]
> Three things must be true before it can connect:
>
> - The token is user-owned, with Workers Builds Configuration: Edit and Workers Scripts: Read.
> - The Cloudflare GitHub App is installed on the owner.
> - The Worker has been deployed once.

## Tests

```sh
bun test
```

Fixtures live in `test/fixtures`. Tests copy them into `.tmp/cli-test/` at the repository
root and remove the copies afterwards.

## Changes from upstream

Forked from [`cloudflare/templates/cli`](https://github.com/cloudflare/templates/tree/2d0183ef33435bad7e9ec175c286ccb26c40514c/cli)
at commit `2d0183ef33435bad7e9ec175c286ccb26c40514c`, under the MIT licence in [`LICENSE`](LICENSE).

<details>
<summary>What changed</summary>

- Runs on Bun with no build step. `zx` became `Bun.$` and `node:fs`, `toml` became
  `Bun.TOML`, `comment-json` and `jsonc-parser` became `Bun.JSONC` plus a small text
  editor for `--fix`, and `commander` became a `node:util` `parseArgs` dispatcher.
  The only runtime dependency is `zod`.
- Removed: `upload` (Cloudflare's internal templates API), `generate-npm-lockfiles`,
  `lint-npm-lockfiles`, `deps-info`, `deps-update`, `setup-hooks` and
  `validate-version-private-package-json` (lint checks `private`; Changesets needs `version`).
- `lint` enforces the rules above instead of upstream's: full observability, Logpush,
  Smart placement, Workers Cache in production and Previews, `nodejs_compat`, a
  compatibility date from the latest `workerd`, `bun.lock`, and secret descriptions.
- `validate-d2c-buttons` expects each kit's own repository instead of a path in
  `cloudflare/templates`, and rejects buttons that point elsewhere.
- `validate-live-demo-links` takes the workers.dev subdomain as an option.
- `preview` uploads Workers Previews with `bun run preview:deploy` instead of the
  dashboard template preview.
- `deploy-live-demos` uses Bun and runs templates one at a time.
- New: `generate`, `mirror` and `builds connect`.
- Tests use `bun test` instead of Vitest.

</details>
