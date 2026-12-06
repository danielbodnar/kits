## Purpose

Defines the command-line client each kit ships for working with a deployed instance of the kit from a terminal.

## ADDED Requirements

### Requirement: Standalone CLI
Each kit SHALL include a CLI that runs with `bunx` from the kit repository and can be compiled to a single executable.

#### Scenario: Run from the repo
- **WHEN** a developer runs `bun run cli -- --help`
- **THEN** it lists every command with a one-line description

### Requirement: Sign in from the terminal
The CLI SHALL sign in to a kit instance through a browser-confirmed device code and store the resulting credential in the user's config directory, never in the repository.

#### Scenario: Device sign-in
- **WHEN** a user runs `<kit> login --url https://example.com` and approves the code in the browser
- **THEN** later commands are authenticated against that instance

### Requirement: Resource commands
The CLI SHALL expose the API's resources as commands (`whoami`, `members`, `invite`, `keys`, `records`, `audit`), with table output for people and `--json` output for scripts.

#### Scenario: JSON output
- **WHEN** a user runs `<kit> records list --json`
- **THEN** stdout is valid JSON and nothing else

### Requirement: Machine-readable command spec
The CLI's commands, flags and arguments SHALL be described in one spec file from which its help, shell completions and reference docs are generated.

#### Scenario: Completions
- **WHEN** a user runs `<kit> completions zsh`
- **THEN** a completion script for every command is printed
