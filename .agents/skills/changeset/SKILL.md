---

name: changeset
description: Create a changeset for the kits monorepo. Use whenever a change needs a changeset, a changelog entry or a version bump, when asked to "add a changeset", or when another skill says to create one.
---

# Changeset

A changeset names the packages a change releases, the semver bump, and the changelog line users read.

## When one is needed

| Changed                                                                    | Changeset                                      |
| -------------------------------------------------------------------------- | ---------------------------------------------- |
| `cli/` (the `templates-cli` package, becoming `create-appx-kit`)           | Yes                                            |
| Any other workspace package listed in the root `package.json` `workspaces` | Yes                                            |
| `core/`, `kits/`, `templates/`                                             | No package to bump today. Skip it and say why. |
| Docs, `openspec/`, `.agents/`, `.github/`, `scripts/`                      | No                                             |

Package names must match the `name` field of the package's `package.json` exactly. Read it; don't guess. Today `cli/package.json` says `templates-cli`.

## Creating the file

```sh
bun changeset add --patch templates-cli -m "Fixes \`generate --check\` reporting deleted kits as stale"
```

This writes a randomly named file in `.changeset/` without the interactive prompt. Use `--minor` or `--major` for other bumps, and a comma-separated list for several packages. For a message with a code example, run `bun changeset add --empty` and edit the file it creates.

## Format

```md
---

## 'templates-cli': patch

Fixes `generate --check` reporting deleted kits as stale
```

- One file can list several packages.
- Bumps: `patch` for fixes, `minor` for new features, `major` for breaking changes. While a package is below 1.0, breaking changes are `minor`.

## The message

It's a public changelog entry. Write it for someone using the CLI, not for the reviewer.

- Start with a third-person present-tense verb: Adds, Fixes, Removes, Changes, Improves, Deprecates. Not the imperative: "Fixes", not "Fix".
- Say what the user sees, not how it was done.
- Name the command or flag in backticks when there is one.
- No mention of tests, internal helpers or file names users never see.

Patch:

```md
---

## 'templates-cli': patch

Fixes `lint --fix` dropping comments from `wrangler.jsonc`
```

Minor, with a short example when usage isn't obvious:

````md
---

## 'templates-cli': minor

Adds `--palette` to choose a colour palette when scaffolding a kit

```sh
bun create appx-kit my-app --kit oat --palette dusk
```
````

Major: say what breaks and how to migrate.

````md
---

## 'templates-cli': major

Removes the `preview` command. Workers Builds creates a preview URL for every branch instead.

```diff
- bun cli/src/index.ts preview templates/oat-template
+ git push origin my-branch
```
````

For long entries, use `####` headings or deeper, never `##` or `###`.

## Refusals

Don't write a changeset that bumps a package the change didn't touch, or that inflates a bump to get attention in release notes. Say why instead.
