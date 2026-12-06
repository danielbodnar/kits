## Purpose

Defines the templates CLI that keeps twenty-six kits consistent: generating them from shared sources, checking them, and publishing them to their own repositories.

## ADDED Requirements

### Requirement: Generate kits from shared sources
The CLI SHALL generate each `templates/<kit>-template` folder from the shared core and that kit's UI layer, so a fix to shared code reaches every kit in one change.

#### Scenario: Regenerate after a core change
- **WHEN** a maintainer changes shared code and runs `templates generate`
- **THEN** every generated template contains the change and nothing else differs

#### Scenario: Stale generated output
- **WHEN** CI runs the check command and a generated template differs from what `generate` would write
- **THEN** the check fails and names the out-of-date files

### Requirement: Lint templates
The CLI SHALL check every template for the required Worker settings, package metadata, README sections, lockfile and deploy button, and fix what can be fixed automatically.

#### Scenario: Missing observability
- **WHEN** a template's Wrangler config lacks observability, logs, traces, Logpush, Smart placement or a current compatibility date
- **THEN** `templates lint` reports each problem and `templates lint --fix` corrects it

### Requirement: Validate deploy buttons
The CLI SHALL check that each README's Deploy to Cloudflare button points at that template's own repository and path.

#### Scenario: Wrong button URL
- **WHEN** a README's button points at another kit or a missing path
- **THEN** validation fails and names the README

### Requirement: Mirror templates to their repositories
The CLI SHALL publish each generated template to `appx-sh/<kit>-template` using the maintainer's GitHub login, creating the repository when it doesn't exist and keeping history linear.

#### Scenario: Mirror after merge
- **WHEN** a change to `templates/<kit>-template` is merged to `main` of the source repository
- **THEN** the mirror job pushes the folder's contents to the root of `appx-sh/<kit>-template` on `main`

### Requirement: Connect Workers Builds
The CLI SHALL connect a template repository to a Worker through Workers Builds with Bun build, deploy and preview commands and build caching on, matching what the dashboard's repository link produces.

#### Scenario: Connect a kit
- **WHEN** a maintainer runs `templates builds connect <kit>`
- **THEN** pushes to `main` of `appx-sh/<kit>-template` build and deploy with Bun, and other branches get preview URLs
