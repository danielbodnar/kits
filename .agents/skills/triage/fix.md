# Fix

Write and test the smallest fix for a diagnosed bug. Leave it in the working tree. Don't commit, push, or open a pull request.

**Always append to `<triageDir>/report.md` before finishing**, including when the fix fails.

## 1. Read the report

Skip with `FIX SKIPPED: <reason>` if the verdict is `intended-behavior` or the diagnosis confidence is `low` or `none`.

## 2. Fix the source

Edit the source the diagnosis named, never the copy and never `templates/`:

- `core/template/**` for shared app code
- `kits/<kit>/**` for one kit
- `cli/src/**` for generation and lint

Follow `.agents/skills/kits-developer/constraints.md`: workerd-safe APIs, house Worker settings, fluid layout, no new dependencies.

If the fix needs a new dependency, stop and say so in the report instead.

## 3. Regenerate and re-run

```sh
bun run generate <kit>
```

Re-run the reproduction from `report.md` against a fresh copy of the regenerated template. The bug should be gone and the baseline should still work.

## 4. Add a test

- CLI bugs: a test in `cli/test/` using the helpers in `cli/test/helpers.ts`.
- Worker bugs: a `bun test` case next to the code in `core/template` if it can run outside workerd; otherwise record the `curl` check in the report as the regression evidence.

Run only the affected file: `bun test cli/test/<file>.test.ts`.

## 5. Check

```sh
bun lint
bun run format:check
bun cli/src/index.ts generate --check
```

## 6. Changeset

If the fix changes a published package (`cli/`), add one:

```sh
bun changeset add --patch templates-cli -m "<what users see fixed>"
```

See `.agents/skills/changeset/SKILL.md`.

## 7. Append to `report.md`

- what changed and why it fixes the root cause
- `git diff` of source, tests and changeset (not `templates/`)
- the commands run and their results
- anything left unverified
