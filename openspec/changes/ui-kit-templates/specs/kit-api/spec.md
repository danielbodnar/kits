## Purpose

Defines the HTTP API each kit exposes for its own UI, its CLI, its MCP server and third parties.

## ADDED Requirements

### Requirement: Versioned JSON API
Each kit SHALL serve a JSON API under `/api/v1` covering the app's resources: current user, organisation, members, invitations, API keys, audit log, notifications and the data grid's records.

#### Scenario: List records
- **WHEN** an authenticated client calls `GET /api/v1/records?limit=50&cursor=...&sort=-created&filter[status]=open`
- **THEN** it gets at most 50 matching records in that order and a cursor for the next page

### Requirement: Authentication
API requests SHALL be authenticated by session cookie or by API key in the `Authorization: Bearer` header, and SHALL be refused with 401 otherwise.

#### Scenario: Invalid key
- **WHEN** a request carries a revoked API key
- **THEN** the API answers 401 with an error body and no data

### Requirement: OpenAPI description
The API SHALL publish an OpenAPI 3.1 document at `/api/v1/openapi.json` generated from the same schemas that validate requests.

#### Scenario: Schema matches behaviour
- **WHEN** a request body violates the published schema
- **THEN** the API answers 400 with the failing fields named

### Requirement: Consistent errors and limits
Errors SHALL use one JSON shape with a stable code and a message free of internal details; request bodies SHALL be size-capped and requests rate limited per key or client.

#### Scenario: Oversized body
- **WHEN** a request body exceeds the cap
- **THEN** the API answers 413 without reading the rest
