# Reproduce

Decide whether the bug is real and reproducible. Reproduction only: no diagnosis, no fix.

**Always write `<triageDir>/report.md` before finishing**, whatever happens. The later steps read nothing else.

## 1. Read the report

From `issueTitle`, `issueBody` and comments, note:

- the kit (`oat`, another kit name) or `core` if it happens in every kit
- expected and actual behaviour
- steps, commands and versions (Bun, Wrangler, Node, OS)
- whether it happens in `astro dev`, `wrangler dev`, or only after deploy

## 2. Check for an early exit

| Reason                | When                                                                           |
| --------------------- | ------------------------------------------------------------------------------ |
| `not-actionable`      | Not a bug: a feature request, question or discussion                           |
| `missing-details`     | No steps to reproduce, or no expected result                                   |
| `unknown-kit`         | Names a kit that isn't in `kits/` and isn't `core`                             |
| `host-specific`       | Only fails on deployed Cloudflare (or another host); every local mode works    |
| `account-specific`    | Needs the reporter's Cloudflare account, secrets, or paid resources            |
| `maintainer-override` | A comment from an `OWNER`, `MEMBER` or `COLLABORATOR` says not to reproduce it |

A later comment can cancel an early exit, for example by adding the missing steps. On an early exit, skip to step 5.

## 3. Set up

```sh
mkdir -p <triageDir>
bun install --frozen-lockfile
bun cli/src/index.ts generate <kit>
cp -R templates/<kit>-template <triageDir>/app
```

For a bug in shared code with no kit, or a kit that has no source yet, copy `core/template` instead. Never edit `templates/` or `core/` to reproduce; work in the copy.

```sh
cd <triageDir>/app
bun install
bunx wrangler d1 migrations apply DB --local
```

Then apply only what the issue says triggers the bug: a page, a config change, a request.

If the bug is in the CLI itself (`generate`, `lint`, `mirror`), reproduce it with `bun cli/src/index.ts <command>` against a copy under `<triageDir>`, not the real tree.

## 4. Reproduce

Prefer the cheapest command that shows the bug:

1. `bun run build` for build errors.
2. `bunx wrangler dev --port 8787` in the background, then `curl -i http://localhost:8787/<path>`, for runtime bugs. Stop it when done (`kill %1` or `pkill -f "wrangler dev"`).
3. `astro dev` only when the bug says it happens there and not in `wrangler dev`.

Then:

- **Trigger it.** Follow the steps and record the exact output.
- **Check the baseline.** Undo the trigger and confirm the app works. If it's still broken, the problem is the setup, not the bug.
- **One run is enough.** Don't retry variations here; that's diagnosis.

## 5. Write `report.md`

The next steps don't see the issue. Copy everything they need:

- title, full body text that matters, and relevant comments
- kit, environment and versions
- numbered steps you ran, with commands
- expected and actual result
- full error output and stack traces
- status: `reproduced`, `not-reproduced`, or `skipped: <reason>`
- anything you noticed about likely causes
