## Purpose

Defines the public marketing pages each kit ships: a landing page and a set of alternative headers built with the kit's own components.

## ADDED Requirements

### Requirement: Landing page
Each kit SHALL serve a landing page at `/` built with the kit's components, with hero, features, pricing, testimonials, FAQ, call to action and footer sections.

#### Scenario: Visit the site
- **WHEN** a visitor opens `/`
- **THEN** the landing page renders with every section and links to sign up, sign in and docs

### Requirement: Header variants
Each kit SHALL offer between three and five distinct landing headers, each viewable on its own page and selectable as the one used on `/`.

#### Scenario: Browse header variants
- **WHEN** a visitor opens `/headers`
- **THEN** the page lists every variant with a link to a full-page preview of each

#### Scenario: Choose the header
- **WHEN** an admin selects a header variant in the CMS site settings
- **THEN** `/` uses that variant on the next request

### Requirement: Landing content is editable
Landing page copy, pricing plans, testimonials and FAQ entries SHALL come from the CMS.

#### Scenario: Edit pricing
- **WHEN** an admin changes a plan's price in the CMS
- **THEN** the landing page shows the new price
