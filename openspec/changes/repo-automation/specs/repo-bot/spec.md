## Purpose

Defines how Claude acts on the repository from GitHub: what triggers it, who can trigger it, and what it may change.

## ADDED Requirements

### Requirement: Review on label
Adding the label `pr: review` to a pull request SHALL run a static review with the `kits-code-review` skill and post the result as one comment on the pull request. The review SHALL NOT push commits.

#### Scenario: Maintainer asks for a review
- **WHEN** a maintainer adds `pr: review` to a pull request from a branch in the repository
- **THEN** a review comment with findings, merge requirements and a verdict appears on the pull request

### Requirement: Adversarial comparison on label
Adding the label `pr: adversary` SHALL run the blue team (`adversary-blue`) on the pull request's base commit to build an independent solution, then the purple team (`adversary-purple`) to compare it with the pull request and post a verdict. Neither team SHALL push commits.

#### Scenario: Blue then purple
- **WHEN** a maintainer adds `pr: adversary`
- **THEN** the blue team's patch is kept as a workflow artifact, and the purple team's comparison is posted as a comment

### Requirement: Triage on label
Adding the label `issue: triage` to an issue SHALL run the `triage` skill, which reproduces the bug against a generated kit, diagnoses it, checks whether the behaviour is intended, and tries a fix. It SHALL post its report on the issue and SHALL NOT open a pull request.

#### Scenario: Reproduced bug
- **WHEN** a maintainer adds `issue: triage` to a bug report naming the oat kit
- **THEN** the issue gets a comment with the reproduction, root cause, verdict and any proposed diff, and no branch or pull request is created

### Requirement: Mentions from maintainers only
A comment or review that mentions `@claude` SHALL start Claude only when its author's association with the repository is `OWNER`, `MEMBER` or `COLLABORATOR`.

#### Scenario: Outside contributor mentions Claude
- **WHEN** a user with no write association comments `@claude fix this`
- **THEN** no Claude job runs

### Requirement: Least privilege
Each bot job SHALL request only the token permissions it uses, the workflow SHALL grant none by default, and the jobs SHALL run only in the owner's repositories.

#### Scenario: Fork of the repository
- **WHEN** the workflow file runs in a fork owned by someone else
- **THEN** every job is skipped
