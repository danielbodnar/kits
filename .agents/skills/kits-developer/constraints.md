# Constraints

Hard rules. Breaking one fails CI, breaks a deploy path, or breaks a kit for users.

## Generated output

- `templates/` is generated. A hand edit is overwritten on the next `generate` and fails `generate --check` until then.
- Fix the source: `core/template` for shared behaviour, `kits/<kit>/` for one kit's UI.
- After changing either, run `bun run generate` and commit the output in the same change.

## Runtime

Template code runs in workerd with `nodejs_compat`.

| Allowed                                                                | Not allowed                                                                 |
| ---------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| Web APIs (`fetch`, `Request`, `crypto.subtle`, `TextEncoder`, streams) | `fs`, `child_process`, `net` and other Node APIs without a workerd polyfill |
| `node:` modules that `nodejs_compat` provides                          | Packages that only work in Node (native addons, `sharp`)                    |
| Bindings from `env` (`DB`, `MEDIA`, `SESSION`)                         | Module-level state that depends on a request                                |

Per-request values (bindings, origin, user) are passed in, not stored at module level. Better Auth is built per request for this reason. A module-level flag like `seeded` in `src/middleware.ts` is fine because it only caches a fact that's true for every request.

The CLI (`cli/`) and `scripts/` run in Bun and may use Node and Bun APIs.

## Worker settings

Every `wrangler.jsonc` in `core/` and every generated template has:

```jsonc
"compatibility_date": "<date of the latest workerd release>",
"compatibility_flags": ["nodejs_compat"],
"upload_source_maps": true,
"observability": {
  "enabled": true,
  "logs": { "enabled": true, "invocation_logs": true },
  "traces": { "enabled": true },
  "issues": { "enabled": true }
},
"logpush": true,
"placement": { "mode": "smart" },
"cache": { "enabled": true },
"previews": { "placement": { "mode": "smart" }, "cache": { "enabled": true } }
```

- Read the compatibility date from `npm view workerd version` (`1.20261203.1` is `2026-12-03`). Never write today's date.
- Bindings the code reads must also appear under `previews`, or preview deploys fail.
- Responses that differ per user send `Cache-Control: private` or `no-store`. Workers Cache keys don't include cookies.
- `bun cli/src/index.ts lint templates` checks all of this. `--fix` repairs it.

## Layout

Fluid always.

- Use flexbox and grid with `repeat(auto-fit, minmax(min(100%, 30rem), 1fr))`, `clamp()`, `%`, `fr`, `ch` and container queries.
- No `max-width` on the page shell or `body`. Reading measure comes from the column, not from a cap.
- No `@media (min-width|max-width: …px)` for layout. No fixed pixel column widths.
- Grid and flex children that hold `pre` or tables get `min-width: 0`.

## Accessibility and themes

- Every interactive element is reachable and operable by keyboard, with a visible focus style.
- Form fields have labels. Icon-only buttons have an accessible name.
- Text and UI tokens meet WCAG AA contrast in every palette, light and dark.
- Respect `prefers-reduced-motion`.

## Dependencies

- Bun only. `bun.lock` is the only lockfile, in the root and in each template.
- Score every new or upgraded package before installing: `sh scripts/socket-score.sh name@version`. Anything under 90 on any score needs the owner's approval. Record it in `docs/dependencies.md`.
- React stays in `kits/chakra-ui` and `kits/radix-ui`, plus EmDash's admin. Never in `core/` site code.
- No Python, no ESLint, no Prettier.

## Process

- A change that touches a workspace package (`cli/`) needs a changeset. See the `changeset` skill.
- New work needs an OpenSpec change. Tick a task only after its check passes.
- Comments follow the `writing-comments` skill.
- Never write to `/tmp`. Scratch data goes in `.tmp/<purpose>/` (gitignored).
