---

name: writing-comments
description: How to write JSDoc (/** */) and inline (//) comments in the kits source for contributors who read it later. Use whenever writing or editing comments in .ts, .js, .mjs or .astro source, including comments added while fixing bugs or building features. Doesn't cover user-facing docs or README files.
---

# Writing comments

Comments here are read months later by someone with none of the context you have now.

## Scope

Covers contributor-facing comments in `core/`, `kits/`, `cli/`, `scripts/` and `.github/scripts/`. Generated files in `templates/` carry the comments of their sources; fix those in `core/` or `kits/`.

User-facing text (kit docs in the CMS, READMEs, CLI help) is written for kit users, not contributors. This skill doesn't cover it.

## The reader

A contributor who knows TypeScript and Cloudflare Workers but sees only the repository at HEAD: not this conversation, not the pull request, not the issue.

1. **Don't narrate history.** "Now", "previously", "no longer", "the new approach" mean nothing at HEAD. Say how the code works.
2. **Don't argue with the reviewer.** "This correctly handles X" belongs in the pull request. A comment justifies the code as it stands.

## Three kinds

| Kind        | Syntax                             | Job         | Holds                                                                |
| ----------- | ---------------------------------- | ----------- | -------------------------------------------------------------------- |
| File header | `//` lines at the top, or `/** */` | Explanation | Why the module exists, how it fits the Worker or CLI, design reasons |
| Item docs   | `/** */` above a declaration       | Reference   | Behaviour, parameters, return value, errors, invariants              |
| Inline      | `//` in a body                     | Rationale   | Only what the code can't say: constraints, workarounds, coupling     |

This repo's files open with a short `//` header that says what the file is for and where it fits, like `core/template/src/worker.ts`. Keep that pattern.

## The deletion test

Before writing a comment, ask: does it say something the reader can't get from the code?

- If names and types already say it, don't write it. If they don't, improve the name.
- Worth a comment: an invariant, a reason, a coupling to code elsewhere, a workaround, surprising dependency behaviour, a security property.

Good, from the setup gate:

```ts
// Constant time: no early exit on the first differing byte.
let diff = 0;
```

## Item docs

- Start with what it returns or does, in plain words.
- One idea per sentence.
- State surprising behaviour: fallbacks, what `null` or an empty result means, side effects.
- Document errors a caller is expected to handle.
- Add an example only when the signature can't show the relationship.

```ts
/** Returns a response when the request must stop at the gate, or null to let it through. */
export function setupGate(request: Request, env: { SETUP_TOKEN?: string }): Response | null;
```

## Workarounds need a link

A workaround, hack or guard against dependency behaviour links the issue, pull request or upstream doc that explains it. Without a link nobody can tell when it's safe to remove.

```ts
// EmDash seeds entries only through its setup wizard, so first boot applies them here.
// Upstream: https://github.com/<owner>/<repo>/issues/<number>
```

## Banned

| Pattern                 | Example                                     | Instead                                                                                |
| ----------------------- | ------------------------------------------- | -------------------------------------------------------------------------------------- |
| Narrating the next line | `// increment the counter`                  | Delete it                                                                              |
| History                 | `// We now read the date from workerd`      | `// The date comes from the latest workerd release so wrangler and the runtime agree.` |
| Talking to the reviewer | `// This fixes the bug from the issue`      | State the invariant the code keeps                                                     |
| Restating the name      | `/** Generates the kit. */`                 | Say what it writes and what it leaves alone                                            |
| Vague hedging           | "handles edge cases", "for various reasons" | Name them or delete                                                                    |
| Section banners         | `// ----- helpers -----`                    | Split the file                                                                         |
| Emoji                   | anywhere                                    | Never                                                                                  |
| `FIXME`                 |                                             | `// TODO:` with a linked issue                                                         |

## Editing existing code

- Keep existing comments. If behaviour changes, correct the specific sentence.
- A comment your change makes false gets fixed in the same diff.
- Match the density around you.

## Before finishing

Re-read only the comments in your diff:

1. Does each pass the deletion test?
2. Does any mention the conversation, the change, or the reviewer?
3. Does every workaround link its source?
4. Would a reader without the diff understand it?

Delete what fails. A missing comment costs less than a misleading one.
