# Testing

## Layers

Pick the smallest layer that proves the behaviour.

| Layer            | Runner                                        | Where                                                                | For                                                    |
| ---------------- | --------------------------------------------- | -------------------------------------------------------------------- | ------------------------------------------------------ |
| Unit             | `bun test`                                    | `cli/test/*.test.ts`, `scripts/*.test.ts`                            | Pure functions, CLI commands against fixtures          |
| Workers runtime  | Vitest with `@cloudflare/vitest-pool-workers` | `core/tests/` (planned)                                              | Code that needs real D1, R2, KV or the Worker entry    |
| End to end       | Playwright                                    | `core/tests/` (planned), run against `wrangler dev` or a preview URL | Page flows: landing, sign-up, sign-in, app, docs, blog |
| Generated output | `bun cli/src/index.ts generate --check`       | CI                                                                   | Templates match their sources                          |
| Template rules   | `bun cli/src/index.ts lint templates`         | CI                                                                   | Worker settings, package metadata, README, lockfile    |

Check which planned folders exist before writing tests for them. Until `core/tests/` exists, prove Worker behaviour with `wrangler dev` and record the commands and results in the OpenSpec task.

## Unit tests

- Put tests next to the code's package: `cli/test/<module>.test.ts`.
- Import from `bun:test`: `describe`, `test`, `expect`.
- Fixtures live in `cli/test/fixtures/<name>/`. Copy one into a scratch folder with `scratch(name)` from `cli/test/helpers.ts`. Scratch folders are under `.tmp/cli-test/`; remove them with `cleanup(dir)`.
- Compare whole trees with `snapshot(dir)` when testing commands that write files.
- No network. Commands that call `gh`, npm or the Cloudflare API take the call as a parameter so tests can pass a fake.

```ts
import { describe, expect, test } from "bun:test";
import { generate } from "../src/generate";
import { cleanup, scratch, snapshot } from "./helpers";

describe("generate", () => {
	test("second run changes nothing", () => {
		const root = scratch("generate");
		try {
			generate({ root, check: false });
			const first = snapshot(root);
			generate({ root, check: false });
			expect(snapshot(root)).toEqual(first);
		} finally {
			cleanup(root);
		}
	});
});
```

## What a good test does

- A bug fix adds a case that fails without the fix.
- A feature covers its observable behaviour and its failure paths.
- Assertions would fail if the behaviour regressed. Running the new lines isn't enough.
- No test asserts counts, paths or hostnames from one machine.

## Running

```sh
bun test                              # everything
bun test cli/test/generate.test.ts    # one file
bun test -t "second run"              # by name
bun run check                         # what CI runs, minus OpenSpec
```

Don't pipe test output through `grep`. Read the pass and fail lines as printed.

## Skills

Skills have evals in `.agents/skills/<name>/evals/evals.json`. `bun run eval:skills:validate` checks them offline. `bun run eval:skills <skill> [id]` runs cases live and spends tokens.
