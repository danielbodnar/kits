## Purpose

Defines the source monorepo's own GitHub automation: checks, labels, security scans, issue housekeeping, dependency updates and releases of the CLI.

## ADDED Requirements

### Requirement: Checks on every pull request
CI SHALL run lint, format check, tests, the stale-template check, eval manifest validation and strict OpenSpec validation on every pull request and push to `main`, and SHALL fail when a pull request changes a workspace package without a changeset.

#### Scenario: Unformatted file
- **WHEN** a pull request adds a file that `bun run format:check` would change
- **THEN** the check fails and names the file

#### Scenario: Missing changeset
- **WHEN** a pull request changes `cli/` and adds no changeset
- **THEN** the changeset check fails

### Requirement: Pinned, least-privilege workflows
Every workflow SHALL default to no token permissions and grant them per job. Every action SHALL be pinned to a full commit SHA with its release tag in a comment. Workflows SHALL pass `actionlint` and `zizmor` with no findings.

#### Scenario: New workflow without pins
- **WHEN** a workflow uses `actions/checkout@v7`
- **THEN** zizmor reports it and the zizmor workflow fails

### Requirement: Labels by area
Pull requests SHALL be labelled by the paths they change: core, kits, CLI, templates, OpenSpec, agent skills and GitHub configuration.

#### Scenario: CLI change
- **WHEN** a pull request changes `cli/src/lint.ts`
- **THEN** it gets the `area: cli` label

### Requirement: Issue housekeeping
Issues labelled as needing a reproduction SHALL get a request for one and SHALL be closed after a period without activity. Issues labelled `issue: wontfix` SHALL get an explanation and be closed as not planned. New issues SHALL be assigned to a maintainer. Open pull requests whose linked issues were all fixed by a merged pull request SHALL be closed as duplicates, except those from maintainers.

#### Scenario: Stale reproduction request
- **WHEN** an issue labelled `issue: needs repro` has had no activity for three days
- **THEN** the daily job comments and closes it as not planned

### Requirement: Dependency updates
Dependabot SHALL propose grouped weekly updates for the Bun workspaces and for GitHub Actions, after a cooldown period.

#### Scenario: New action release
- **WHEN** a pinned action publishes a new release
- **THEN** Dependabot opens one grouped pull request that updates the SHA and its version comment

### Requirement: CLI releases
Merges to `main` SHALL open or update a Changesets release pull request; merging it SHALL publish every public workspace package to npm with provenance through trusted publishing, without a stored npm token. A pull request labelled `pr: preview` SHALL publish a preview build of the CLI through pkg.pr.new.

#### Scenario: Release pull request merged
- **WHEN** the release pull request for `create-appx-kit` is merged
- **THEN** the package is published to npm with a provenance statement and a GitHub release is created
