---

name: pr-writer
description: Write or update kits pull request titles and bodies that a reviewer can read in under a minute. Use whenever asked to create, open or draft a pull request, or to update a PR title, body, description or summary.
---

# PR writer

A pull request body says what changed, how it works, and why it matters. It isn't a task log.

## Title

- Plain language, specific, short. Say the outcome: `Fix stale templates after a core rename`.
- No conventional-commit prefixes (`fix:`, `feat(cli):`). Commit messages use them; titles don't.

## Body

Use this structure. Follow `.github/PULL_REQUEST_TEMPLATE.md` when it differs.

```md
## Changes

- <Behaviour change and why it matters>
- <How it works, at reviewer level>

## Testing

- <Test added or changed, and what it covers>

## Docs

- <No docs change, because ...> | <Docs updated in ...>

Implements `openspec/changes/<name>` tasks 1.2, 1.3.
```

### Changes

- What works now that didn't before, and how.
- Name the area: `core/`, a kit, `cli/`, a workflow, a skill.
- If templates were regenerated, say which source change caused it. Don't list every generated file.
- Leave out "added tests", "added a changeset" and process notes.

### Testing

- Tests added or changed, and why an assertion changed.
- For Worker behaviour proved by hand, the commands and what they returned (`wrangler dev`, `curl -i /api/v1/health` → 200).
- Not "all tests pass". CI shows that.

### Docs

- One line. If none are needed, say why.

### OpenSpec

If the change implements OpenSpec tasks, name the change and the task numbers. Tick a task only once its check has passed.

## Length

Default short. One or two bullets per section is normal.

Too long:

> - Updates the `lint` command in `cli/src/lint.ts` so that the `previews` block of `wrangler.jsonc` is checked for `placement.mode` set to `"smart"` and `cache.enabled` set to `true`, matching the top-level checks that already existed, because previews could otherwise deploy without them.

Better:

> - `lint` now checks Smart placement and cache under `previews`, as it already did at the top level.

## Changesets

A change to a workspace package (`cli/`) needs a changeset. Before posting, check `.changeset/`. If one's missing, write it with the `changeset` skill. Don't mention it in Changes.

## Before posting

- Title is plain language, no commit prefix.
- Changes describe behaviour, not process.
- Testing lists tests, not test runs.
- Docs decision is explicit.
- Changeset present when `cli/` changed.
- Write as the author, in the first person if a pronoun is needed. No AI attribution lines.
