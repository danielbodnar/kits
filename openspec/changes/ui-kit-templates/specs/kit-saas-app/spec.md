## Purpose

Defines the signed-in application each kit ships: the dashboards and sub-pages a SaaS product needs, built with the kit's components.

## ADDED Requirements

### Requirement: Signed-in only
Every page under `/app` SHALL require a signed-in session and redirect to sign-in otherwise, returning to the requested page afterwards.

#### Scenario: Anonymous visit
- **WHEN** a visitor without a session opens `/app/settings`
- **THEN** they're sent to `/sign-in` and, after signing in, back to `/app/settings`

### Requirement: Application pages
Each kit SHALL provide these pages: overview dashboard, analytics, data grid, activity feed, notifications, team members and invitations, organisation settings, profile, security (password, sessions, two-factor), API keys, billing and plans, audit log, onboarding, and empty, error and 404 states.

#### Scenario: Navigate the app
- **WHEN** a signed-in user opens the app sidebar
- **THEN** every page above is reachable and renders without errors

### Requirement: Data grid
The data grid page SHALL load rows from the kit's API page by page as the user scrolls, with per-column sorting and filtering from the column header.

#### Scenario: Filter and scroll
- **WHEN** a user applies a column filter and scrolls to the end of the loaded rows
- **THEN** the next page of matching rows loads and the sort and filter stay applied

### Requirement: Dashboard design
Dashboard-design kits (pulse, tender, signal, rapport, assist, mailroom, endpoint, tokenwise, uptimer, verdict) SHALL keep the pages and domain of their original dashboard in addition to the common pages.

#### Scenario: Pulse kit
- **WHEN** a user opens the Pulse kit app
- **THEN** its subscription, churn, cohort and coupon pages are present alongside the common pages

### Requirement: Agent-generated and agent-operated UI (ui-sdk kit)
The ui-sdk kit SHALL render A2UI messages with catalog components built on UI SDK behaviours, and SHALL expose the page to agents through the UI SDK agent bridge, honouring off-limits, secret and confirm marks.

#### Scenario: Generate then operate
- **WHEN** an agent sends an A2UI surface with a form and then asks to fill and submit it
- **THEN** the form renders, the agent fills it through the bridge, and submission waits for the user's confirmation when the submit control is marked confirm
