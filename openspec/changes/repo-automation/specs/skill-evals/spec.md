## Purpose

Defines how skill evals are validated without a model and run against one.

## ADDED Requirements

### Requirement: Offline manifest validation
`bun run eval:skills:validate` SHALL check every eval manifest without calling a model: valid JSON in the expected shape, a `skill_name` that matches an existing skill, unique positive case ids, non-empty prompts, expected outputs and assertions, and input files that exist inside the repository. It SHALL run in `bun run check` and in CI.

#### Scenario: Valid manifests
- **WHEN** every manifest is well formed
- **THEN** the command prints one line per skill with its case count and exits 0

#### Scenario: Missing input file
- **WHEN** a case lists a file that doesn't exist or lies outside the repository
- **THEN** the command exits 1 and names the manifest, the case and the path

### Requirement: Live runs with the claude CLI
`bun run eval:skills` SHALL run each selected case with the `claude` CLI in headless mode: a subject run in a disposable workspace holding only the case's input files and the mounted skills, without any `evals/` directory, then a judge run that grades every assertion. A case passes only when the subject used the target skill and the judge passed every assertion.

#### Scenario: Run one case
- **WHEN** a maintainer runs `bun run eval:skills changeset 1`
- **THEN** one subject run and one judge run happen, the result shows pass or fail per assertion, and the workspace is removed afterwards

#### Scenario: Expected results stay hidden
- **WHEN** the subject run starts
- **THEN** no file from any skill's `evals/` directory exists in its workspace

### Requirement: Configurable models and cost
The subject and judge models SHALL be set through environment variables, with defaults, and each run SHALL have a spending cap.

#### Scenario: Override the judge
- **WHEN** `SKILL_EVAL_JUDGE_MODEL` is set
- **THEN** the judge run uses that model and the subject model is unchanged

### Requirement: No eval framework dependency
The runner SHALL use Bun and the `claude` CLI only, with no added npm dependency.

#### Scenario: Install
- **WHEN** `bun install --frozen-lockfile` runs on a clean checkout
- **THEN** the lockfile is unchanged by this capability
