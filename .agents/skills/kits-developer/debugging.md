# Debugging

## Where is it failing?

| Symptom                                       | Start here                                                                                                                                     |
| --------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `generate --check` lists files                | The source in `core/` or `kits/<kit>/` changed without regenerating, or someone edited `templates/`. Run `bun run generate` and read the diff. |
| `lint templates` fails                        | The message names the rule. `--fix` repairs most. See `cli/README.md` for the rules.                                                           |
| `/api/*` returns 404 JSON                     | Hono matched the prefix but no route. Check `src/api/app.ts`.                                                                                  |
| `/api/*` returns HTML                         | The path missed `HONO_PATHS` in `src/worker.ts` and went to Astro.                                                                             |
| Setup page returns 401 or 403                 | The setup gate. Expected without `SETUP_TOKEN` off loopback. See `src/setup-gate.ts`.                                                          |
| Seed content missing on a fresh database      | `src/middleware.ts`. Check the `appx:content_seeded` option row and the seed's `validateSeed` result.                                          |
| Auth tables missing                           | `wrangler d1 migrations apply DB --local` wasn't run. EmDash creates only its own tables.                                                      |
| Works in `astro dev`, fails in `wrangler dev` | A Node-only API or package. `astro dev` isn't workerd.                                                                                         |
| Deploy button fails                           | The template folder isn't self-contained, or a binding isn't auto-provisionable.                                                               |

## Reproduce locally

```sh
bun run generate oat                      # or the kit in question
cd templates/oat-template                 # or core/template for shared code
bun install
bunx wrangler d1 migrations apply DB --local
bun run build
bunx wrangler dev --port 8787             # stop it when done
curl -i http://localhost:8787/api/v1/health
```

- Start `wrangler dev` in the background and stop it when done. Don't leave servers running.
- Use a fresh `.wrangler/` state when a bug is about first boot: delete the template's `.wrangler/state` first.
- Run D1 queries directly: `bunx wrangler d1 execute DB --local --command "select name from sqlite_master"`.

## Logging

- Add `console.log("[debug]", value)` in the Worker. `wrangler dev` prints it.
- Remove every debug line before committing.
- In production, observability is on: read logs and traces in the dashboard or with `wrangler tail`.

## The CLI

```sh
bun cli/src/index.ts help <command>
bun cli/src/index.ts generate --check
bun cli/src/index.ts mirror oat --dry-run
```

Stack traces point at `cli/src/*.ts` directly; there's no build step.

## Dependencies

Stack frames inside `node_modules/` belong to a dependency. Read its source there, but fix the call site in this repository, or pin a version after scoring it with Socket.
