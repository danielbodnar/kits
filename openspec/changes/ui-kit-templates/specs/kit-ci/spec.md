## Purpose

Defines the checks and deployments every kit repository runs, both in the source monorepo and in each generated repository.

## ADDED Requirements

### Requirement: Checks on every pull request
Each kit repository SHALL run type checks, lint and format checks, unit tests, Worker tests in the Workers runtime, and a build on every pull request.

#### Scenario: Failing test
- **WHEN** a pull request breaks a unit test
- **THEN** the check fails and the pull request shows which test

### Requirement: Preview deployments
Every non-production branch SHALL get a preview URL through Workers Builds, posted on the pull request, using preview-only D1, R2 and KV resources.

#### Scenario: Open a pull request
- **WHEN** a branch is pushed and a pull request opened
- **THEN** the pull request gets a comment with a working preview URL that doesn't touch production data

### Requirement: Production deploys
Merges to `main` SHALL apply pending D1 migrations and deploy to production, with observability, logs, traces and Logpush enabled.

#### Scenario: Merge with a migration
- **WHEN** a merge adds a D1 migration
- **THEN** the migration runs before the new version takes traffic

### Requirement: End-to-end smoke test
CI SHALL run a browser smoke test over the landing, sign-up, sign-in, app, docs and blog pages against the preview deployment, failing on console errors or failed requests.

#### Scenario: Broken page
- **WHEN** a preview's docs page throws a console error
- **THEN** the smoke test fails and attaches a screenshot
