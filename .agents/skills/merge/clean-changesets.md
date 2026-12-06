# Clean changesets

Remove changeset files that `main` already released, so the branch doesn't release the same change twice.

## Background

When `main` releases, Changesets deletes the consumed `.changeset/*.md` files and writes the entries into each package's `CHANGELOG.md`. A branch that diverged before the release can bring those files back in a merge. Left in place, they bump the package again for a change users already have.

## Inputs

- The merge has run. Dependencies may not be installed; don't run anything that needs `node_modules`.

## 1. Find changesets new on this branch

```sh
git diff --name-only --diff-filter=A origin/main -- .changeset/
```

## 2. Check each one

For each file:

1. Read its front matter (packages and bumps) and its message.
2. Look for the message in the package's changelog on `main`:

   ```sh
   git show origin/main:cli/CHANGELOG.md | rg -F '<first line of the message>'
   ```

3. Check whether the file existed on `main` and was deleted by a release commit:

   ```sh
   git log origin/main --diff-filter=D --format='%h %s' -- .changeset/<file>
   ```

A changeset is stale only with evidence: its message is in the released changelog, or a release commit on `main` deleted it. A version number that moved for other reasons isn't evidence.

## 3. Remove stale ones

```sh
git rm .changeset/<file>
```

## Never remove

- `.changeset/config.json` or `.changeset/README.md`.
- A changeset with no evidence of release. When unsure, keep it and say why.
- A changeset that only exists on this branch.

## Output

- Removed files, each with its evidence.
- Kept files, each with a one-line reason.

Don't commit, install or push.
