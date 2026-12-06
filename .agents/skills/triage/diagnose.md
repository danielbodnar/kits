# Diagnose

Find the root cause of a reproduced bug. Diagnosis only: no verdict, no fix.

**Always append to `<triageDir>/report.md` before finishing**, even when the cause isn't found.

## 1. Read the report

If the status isn't `reproduced`, append `DIAGNOSIS SKIPPED: not reproduced`, set confidence to `none` and stop.

Re-run the reproduction once if you need to see the failure yourself.

## 2. Find the code

Map the failing path to its source. The reproduction ran a copy, so trace each file back to where it's generated from:

| In the template copy                                                                   | Source                                            |
| -------------------------------------------------------------------------------------- | ------------------------------------------------- |
| `src/worker.ts`, `src/api/**`, `src/auth/**`, `src/setup-gate.ts`, `src/middleware.ts` | `core/template/src/`                              |
| Kit pages, components, styles, `kit.json` overrides                                    | `kits/<kit>/`                                     |
| `wrangler.jsonc`, `package.json`                                                       | `core/template/`, merged by `cli/src/generate.ts` |
| Generated file layout or a missing file                                                | `cli/src/generate.ts`                             |
| Lint findings                                                                          | `cli/src/lint.ts`                                 |

Search with `rg` for the error message, the route, or the binding name. Read `.agents/skills/kits-developer/architecture.md` if the path isn't obvious.

## 3. Confirm with evidence

- Add `console.log("[triage]", value)` in the copy, not in the source tree, and re-run.
- Check whether the failing call is Node-only. `astro dev` runs Node; `wrangler dev` runs workerd.
- For data bugs, query D1 directly: `bunx wrangler d1 execute DB --local --command "<sql>"`.
- For a stack frame inside `node_modules/`, read that package's source, then find the call site in this repo.

Stop when one explanation accounts for every observation.

## 4. Append to `report.md`

- root cause in one or two sentences
- the source file and line in `core/`, `kits/` or `cli/`, not the copy
- the evidence: log output, the query result, the code path
- confidence: `high`, `medium` or `low`, and why
- other theories you ruled out, and how
