# Delta for project-tooling

## MODIFIED Requirements

### Requirement: Reproducible Installation

The project MUST install with `npm ci` from a committed lockfile, using only the prerequisites documented in the README. Docker is a documented prerequisite for the local database, but installation MUST NOT require it to be running.
(Previously: no Docker prerequisite.)

#### Scenario: Install from a fresh clone

- GIVEN a fresh clone on a machine with the documented prerequisites
- WHEN the contributor runs `npm ci`
- THEN the installation exits successfully
- AND the lockfile is not modified

#### Scenario: Install with Docker stopped

- GIVEN a fresh clone and Docker not running
- WHEN the contributor runs `npm ci`
- THEN the installation exits successfully

### Requirement: Project Commands

The project MUST provide npm commands for development, lint, typecheck, unit tests, database tests, end-to-end tests, production build, local database start, reset and stop, and demo load and removal. The unit tests MUST run with `npm test` and the end-to-end tests with `npm run test:e2e`. Lint, typecheck, `npm test` and build MUST work with Docker stopped and no env values. Database tests and end-to-end tests MUST require the local database and MUST fail with a clear message, never skip, when it is not running. Each check command MUST exit with a non-zero status when it finds a failure.
(Previously: no database, database test or demo commands, and no check depended on a local database.)

#### Scenario: All checks pass on the scaffold

- GIVEN an installed project with the documented test prerequisites and the local database running
- WHEN the contributor runs lint, typecheck, unit tests, database tests, end-to-end tests and build
- THEN every command exits successfully

#### Scenario: Development server serves the application

- GIVEN an installed project
- WHEN the contributor runs the development command and opens the home page
- THEN the Spanish home page is served

#### Scenario: A failure is reported

- GIVEN a test with a failing assertion
- WHEN the contributor runs the command that executes it
- THEN the command exits with a non-zero status

#### Scenario: Docker-free checks

- GIVEN Docker is stopped and no env values exist
- WHEN the contributor runs lint, typecheck, `npm test` and build
- THEN every command exits successfully

#### Scenario: Database tests without a database

- GIVEN the local database is not running
- WHEN the contributor runs the database test command
- THEN it exits with a non-zero status and states that the database is unavailable
- AND no test is reported as skipped or passed because of it

### Requirement: Contributor README

The repository MUST include a short README stating the prerequisites (including Docker), setup steps (including the local database, the env variables it needs and any test browser installation), available commands (including database, database test and demo commands), which checks need the local database, and the business-rule directory import rule. It MUST state that resetting the database and running tests may remove loaded demo data, if they do.
(Previously: no database or demo information.)

#### Scenario: Following the README

- GIVEN a contributor with a fresh clone and no prior project knowledge
- WHEN they follow only the README
- THEN they can install, run and test the project
- AND they know which imports the business-rule directory forbids

#### Scenario: Demo instructions

- GIVEN a contributor with the local database running
- WHEN they follow only the README
- THEN they can load the example demo file and remove it

### Requirement: Repository Hygiene

Version control MUST ignore env files, installed dependencies, build and test output, local tool state, local database state, and the local demo file and photos. No secret, client data, local tool state or demo photo SHALL be tracked. An env example file MUST NOT be added unless the application needs a variable; if one is added, it MUST be tracked and MUST NOT contain secret values.
(Previously: no local database state or demo files to ignore.)

#### Scenario: Local files stay untracked

- GIVEN local env files, dependencies, build output, test output and local tool state exist
- WHEN the contributor inspects the version control status
- THEN none of them are listed as candidates to commit

#### Scenario: Database state and demo files stay untracked

- GIVEN a local database has been started and a demo file and photos exist
- WHEN the contributor inspects the version control status
- THEN neither database state nor demo files are listed as candidates to commit
