## Purpose

Defines how each kit's content is managed through EmDash: which content is editable, who edits it, and how the CMS is reached.

## ADDED Requirements

### Requirement: EmDash admin
Each kit SHALL include EmDash, with its admin at `/_emdash/admin`, storing content in D1 and media in R2.

#### Scenario: First admin
- **WHEN** the first person opens the admin setup page of a new deployment
- **THEN** they must enter the setup token from the deploy secrets before an admin account is created

### Requirement: Managed content
Landing page sections, header choice, pricing, testimonials, FAQ, docs pages, blog posts, changelog entries, navigation menus and site settings (name, palette default, social links) SHALL be EmDash content.

#### Scenario: Publish a post
- **WHEN** an admin publishes a blog post
- **THEN** it appears on `/blog` and in the RSS feed on the next request

### Requirement: Seed content
Each kit SHALL ship seed content for every managed type, written for that kit, applied on first boot.

#### Scenario: Fresh deploy
- **WHEN** a kit is deployed to a new account
- **THEN** its landing page, docs and blog show the seed content
