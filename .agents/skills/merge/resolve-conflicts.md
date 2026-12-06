# Resolve conflicts

Resolve every conflict left by `git merge origin/main` on a long-lived branch, so that install and generate can run.

## Inputs

- `branch`: the branch being merged into.
- `hasConflicts`: whether the merge left conflicts.
- The merge has run but isn't committed. Conflict markers are in the tree.

## 1. List conflicted files

```sh
git diff --name-only --diff-filter=U
```

## 2. Resolve by file type

### `bun.lock` (root or `core/template`)

Take the branch's side, then let Bun rebuild it after the manifests are resolved:

```sh
git checkout --ours bun.lock
```

Don't edit it by hand. The `fix-ci` step or the person running the merge runs `bun install` afterwards.

### `templates/**`

Generated. Take either side; it's rewritten from source in step 4.

```sh
git checkout --ours -- templates/
```

### `package.json`

- Dependencies: keep the newer exact version of each. Keep a dependency that only one side added. If one side swapped a package for another, keep whichever the source on the merged tree imports.
- Scripts: keep both sides' scripts. If both changed the same script, combine them so both behaviours survive (for example a `check` script gains steps from each side).
- `version`: keep the branch's value. Changesets set versions on `main` at release time.

### `wrangler.jsonc`

Keep every house setting from both sides (see `.agents/skills/kits-developer/constraints.md`). For `compatibility_date`, take the later date.

### Source (`.ts`, `.astro`, `.mjs`, `.css`)

- A bug fix from `main` carries over. Adapt it to the branch's API if they differ.
- An API change on the branch wins. Adapt `main`'s code to it.
- When unsure, prefer the side whose tests cover the code, and say so in the output.

### `.changeset/*.md`

Keep both. The `clean-changesets` step decides.

### `openspec/**`

Keep both sides' content. Log entries are append-only: keep every entry from both sides, in date order.

### Other Markdown

Merge both sides' facts. Don't drop a section either side added.

## 3. Stage resolved files

```sh
git add <file>
```

## 4. Regenerate templates

Once `core/`, `kits/` and `cli/` have no markers:

```sh
bun run generate
git add templates/
```

If `generate` fails because dependencies aren't installed, say so and leave it for `fix-ci`.

## 5. Check for markers

```sh
rg -n '^(<<<<<<<|=======|>>>>>>>)( |$)' --glob '!node_modules' .
```

Resolve anything left.

## Output

- Files resolved, each with the rule applied.
- Whether `bun.lock` and `templates/` still need `bun install` and `bun run generate`.
- Anything left for a person, with the reason.

Don't commit, install or push.
