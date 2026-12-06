## Purpose

Defines how a developer gets a kit, runs it locally and deploys it to Cloudflare, and what each kit repository must contain to make that work.

## ADDED Requirements

### Requirement: One standalone repository per kit
Each kit SHALL be published as its own public repository `appx-sh/<kit>-template` whose root is the complete application, with no dependency on a workspace, a sibling folder or a private package.

#### Scenario: Install with bun create
- **WHEN** a developer runs `bun create appx-sh/<kit>-template my-app`
- **THEN** `my-app` contains the application, `bun install` succeeds, and `bun run dev` serves it locally

#### Scenario: Install with create-cloudflare
- **WHEN** a developer runs `npm create cloudflare -- my-app --template appx-sh/<kit>-template` or the same with `--template appx-sh/kits/templates/<kit>-template`
- **THEN** the project is created and deploys with `wrangler deploy`

### Requirement: Deploy to Cloudflare button
Each kit README SHALL carry a Deploy to Cloudflare button that deploys the kit to a new account with no manual steps other than entering secrets.

#### Scenario: One-click deploy
- **WHEN** a user follows the button and enters the requested secrets
- **THEN** Cloudflare creates the repository, provisions every D1, R2 and KV resource the kit binds, builds it with Workers Builds, and the deployed URL serves the landing page

#### Scenario: Secrets are described
- **WHEN** the deploy page asks for a secret
- **THEN** it shows a description of what the secret is for and how to generate it

### Requirement: Works when connected to Workers Builds
A kit repository SHALL build and deploy when connected to a Worker through Workers Builds, using only the commands in its `package.json`.

#### Scenario: Push to production branch
- **WHEN** a commit is pushed to `main` of a connected repository
- **THEN** Workers Builds runs the build and deploy commands and the new version is live

### Requirement: First boot is usable
A freshly deployed kit SHALL apply its database migrations and seed content on first start, so every public page renders without a manual setup step.

#### Scenario: Empty database
- **WHEN** a kit starts against an empty D1 database
- **THEN** the landing page, docs and blog render their seed content, and sign-up works
