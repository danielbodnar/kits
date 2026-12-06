# Verify

Decide whether the behaviour is a bug or intended. Verification only: no fix.

**Always append to `<triageDir>/report.md` before finishing.**

## 1. State the claim

From the report, write one sentence: what the reporter says should happen instead.

## 2. Look for intent

Check, in this order:

1. The kit's or core's README, `docs/`, and `cli/README.md`.
2. The OpenSpec specs that cover it: `openspec/specs/` and `openspec/changes/**/specs/`. A `SHALL` requirement is the strongest evidence.
3. Comments and tests near the code the diagnosis named.
4. `git log -L` or `git blame` on those lines, and the commit messages.
5. Platform behaviour: what Cloudflare Workers, D1, Astro or EmDash document. A limit of the platform isn't a kit bug.

Common intended behaviours here:

- The setup page refuses requests off loopback without `SETUP_TOKEN`.
- `/api/*` routes go to Hono, not Astro.
- Templates are generated, so edits to `templates/` are overwritten.
- Auth tables need `wrangler d1 migrations apply`; EmDash doesn't create them.

## 3. Verdict

| Verdict             | When                                                                                 |
| ------------------- | ------------------------------------------------------------------------------------ |
| `bug`               | The behaviour contradicts a spec, the docs, or what the code was plainly meant to do |
| `intended-behavior` | A spec, doc, comment or commit says it's deliberate, or it's a platform rule         |
| `unclear`           | No evidence either way                                                               |

## 4. Append to `report.md`

- the claim
- the verdict and confidence
- the evidence, with paths and links
- for `intended-behavior`: what the reporter could do instead, or whether it's worth an enhancement request
