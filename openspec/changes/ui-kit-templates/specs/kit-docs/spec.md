## Purpose

Defines the documentation set each kit ships, organised by the Diátaxis framework and rendered with the kit's own components.

## ADDED Requirements

### Requirement: Diátaxis sections
Each kit's docs at `/docs` SHALL be split into four sections: tutorials, how-to guides, reference and explanation, each with its own index page.

#### Scenario: Browse docs
- **WHEN** a visitor opens `/docs`
- **THEN** the page links to all four sections and states what each is for

### Requirement: Starter content
Each section SHALL ship with real content about the kit: at least one tutorial (from install to first deploy), how-to guides for each feature, and explanation pages for architecture, auth and theming.

#### Scenario: First tutorial
- **WHEN** a developer follows the getting-started tutorial on a clean machine
- **THEN** they finish with the kit running locally and deployed to their own account

### Requirement: Generated reference
The reference section SHALL include API, CLI and MCP references generated from the OpenAPI document, the CLI command spec and the MCP tool schemas, and SHALL be regenerated on every build.

#### Scenario: New API route
- **WHEN** a route is added to the API and the kit is rebuilt
- **THEN** it appears in the API reference without editing docs by hand

### Requirement: Docs features
Docs pages SHALL have a sidebar, an on-page table of contents, previous and next links, full-text search, copy buttons on code blocks, and an "edit this page" link to the CMS.

#### Scenario: Search
- **WHEN** a visitor searches the docs for a term in a page body
- **THEN** that page appears in the results

### Requirement: Blog and changelog
Each kit SHALL ship a blog at `/blog` with an RSS feed, and a changelog page.

#### Scenario: RSS
- **WHEN** a reader requests `/blog/rss.xml`
- **THEN** it returns a valid RSS feed of published posts
