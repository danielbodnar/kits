## Purpose

Defines account and session behaviour for each kit's end users. CMS administrators sign in through EmDash and are covered by kit-cms.

## ADDED Requirements

### Requirement: Sign up and sign in
Users SHALL be able to create an account with email and password and sign in and out, with sessions stored server-side.

#### Scenario: New account
- **WHEN** a visitor submits the sign-up form with a new email and a valid password
- **THEN** the account is created, a verification email is sent, and the user lands in `/app/onboarding`

#### Scenario: Wrong password
- **WHEN** a user signs in with a wrong password
- **THEN** sign-in fails with a message that doesn't say whether the email exists

### Requirement: Email verification
New accounts SHALL be asked to verify their email address through a single-use link.

#### Scenario: Verify
- **WHEN** a user opens the verification link before it expires
- **THEN** the account is marked verified and the link stops working

### Requirement: Password recovery
Users SHALL be able to reset a forgotten password through a single-use, time-limited link sent by email.

#### Scenario: Reset password
- **WHEN** a user requests a reset and opens the link within its lifetime
- **THEN** they can set a new password and every other session for the account is signed out

#### Scenario: Unknown email
- **WHEN** someone requests a reset for an address with no account
- **THEN** the page shows the same confirmation as for a real account and no email is sent

### Requirement: Email delivery
Auth emails SHALL be sent through Cloudflare Email Service when it's configured; without it, local development SHALL print the link to the console and production SHALL refuse the flows that need email.

#### Scenario: Local development
- **WHEN** a developer runs the kit locally without email configured and requests a reset
- **THEN** the reset link is printed in the dev server log

### Requirement: Sessions and security settings
Users SHALL be able to list and revoke their sessions, change their password, and turn on TOTP two-factor authentication.

#### Scenario: Revoke a session
- **WHEN** a user revokes another session from `/app/security`
- **THEN** requests from that session are treated as signed out

### Requirement: API keys
Users SHALL be able to create, name, list and revoke API keys; a key is shown once at creation and only a prefix afterwards.

#### Scenario: Create a key
- **WHEN** a user creates a key
- **THEN** the full key is displayed once and later listings show only its prefix and last use

### Requirement: Abuse protection
Sign-in, sign-up and reset endpoints SHALL be rate limited per client and SHALL use secure, HTTP-only, same-site cookies.

#### Scenario: Repeated failures
- **WHEN** a client exceeds the sign-in rate limit
- **THEN** further attempts get HTTP 429 with a retry time
