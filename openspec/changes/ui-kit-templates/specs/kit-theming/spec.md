## Purpose

Defines colour scheme and palette behaviour, applied the same way across the landing page, app, auth pages and docs of every kit.

## ADDED Requirements

### Requirement: Light and dark
Every page SHALL support light and dark schemes, defaulting to the visitor's system preference, with a toggle offering light, dark and system.

#### Scenario: Toggle persists
- **WHEN** a visitor chooses dark and opens another page
- **THEN** the other page renders dark with no flash of the light scheme

### Requirement: Palettes
Each kit SHALL offer at least four colour palettes, each defined for both schemes, selectable by the visitor and settable as the site default in the CMS.

#### Scenario: Change palette
- **WHEN** a visitor picks another palette
- **THEN** accent, surface and chart colours change on every page, in both schemes

### Requirement: Contrast
Every palette SHALL meet WCAG 2.2 AA contrast for text and interactive elements in both schemes.

#### Scenario: Contrast check
- **WHEN** CI runs the contrast check over each palette
- **THEN** it fails if any text or control pair is below AA

### Requirement: Fluid layout
Layouts SHALL adapt to their container with no fixed page width cap and no pixel breakpoints, so wide screens show more content rather than more margin.

#### Scenario: Wide screen
- **WHEN** the app is viewed at 3840 px wide
- **THEN** content fills the width in more columns, and at 360 px nothing scrolls sideways
