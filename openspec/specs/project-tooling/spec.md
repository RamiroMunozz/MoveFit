# project-tooling Specification

## Purpose

Defines how a contributor installs, runs, checks, tests and builds the MoveFit application, and what the home page shows.

## Requirements

### Requirement: Reproducible Installation

The project MUST install with `npm ci` from a committed lockfile, using only the prerequisites documented in the README.

#### Scenario: Install from a fresh clone

- GIVEN a fresh clone on a machine with the documented prerequisites
- WHEN the contributor runs `npm ci`
- THEN the installation exits successfully
- AND the lockfile is not modified

### Requirement: Project Commands

The project MUST provide npm commands for development, lint, typecheck, unit tests, end-to-end tests and production build. The unit tests MUST run with `npm test` and the end-to-end tests with `npm run test:e2e`. Each check command MUST exit with a non-zero status when it finds a failure.
(Previously: the development server scenario expected the placeholder home page.)

#### Scenario: All checks pass on the scaffold

- GIVEN an installed project with the documented test prerequisites
- WHEN the contributor runs lint, typecheck, unit tests, end-to-end tests and build
- THEN every command exits successfully

#### Scenario: Development server serves the application

- GIVEN an installed project
- WHEN the contributor runs the development command and opens the home page
- THEN the Spanish home page is served

#### Scenario: A failure is reported

- GIVEN a test with a failing assertion
- WHEN the contributor runs the command that executes it
- THEN the command exits with a non-zero status

### Requirement: Meaningful Initial Tests

The unit test command and the end-to-end test command MUST each run at least one test that asserts behavior delivered by the application. These tests MUST NOT depend on business logic that the application does not deliver.
(Previously: tests asserted the foundation change's behavior, including placeholder home content, and could not depend on invented business logic.)

#### Scenario: Unit tests verify real behavior

- GIVEN an installed project
- WHEN the contributor runs `npm test`
- THEN at least one test executes and passes
- AND it asserts behavior delivered by the application

#### Scenario: End-to-end test verifies the home page

- GIVEN an installed project with the required test browser
- WHEN the contributor runs `npm run test:e2e`
- THEN at least one test loads the home page and verifies its Spanish content and its way into the catalog
### Requirement: Spanish Home Page With Catalog Entry

The home page MUST show minimal content in neutral, professional Spanish suitable for an Argentina-facing store, and the document MUST declare Spanish as its language. The page MUST offer a way to reach the catalog. It MUST NOT itself show products or prices, MUST NOT offer cart, ordering or other business features beyond that entry, MUST NOT introduce final branding, and MUST NOT show the scaffolder's default content.
(Previously: a placeholder home page that offered no catalog, pricing or other business features.)

#### Scenario: Visitor opens the home page

- GIVEN the application is running
- WHEN a visitor opens the home page
- THEN Spanish content with a link to the catalog is visible
- AND the document language is declared as Spanish

#### Scenario: No premature or default content

- GIVEN the application is running
- WHEN a visitor inspects the home page and its document title
- THEN no cart, ordering or final branding is present
- AND no English default scaffold text is present

### Requirement: Contributor README

The repository MUST include a short README stating the prerequisites, setup steps (including any test browser installation), available commands and the business-rule directory import rule.

#### Scenario: Following the README

- GIVEN a contributor with a fresh clone and no prior project knowledge
- WHEN they follow only the README
- THEN they can install, run and test the project
- AND they know which imports the business-rule directory forbids

### Requirement: Repository Hygiene

Version control MUST ignore env files, installed dependencies, build and test output, and local tool state. No secret or local tool state SHALL be tracked. An env example file MUST NOT be added unless the application needs a variable; if one is added, it MUST be tracked and MUST NOT contain secret values.

#### Scenario: Local files stay untracked

- GIVEN local env files, dependencies, build output, test output and local tool state exist
- WHEN the contributor inspects the version control status
- THEN none of them are listed as candidates to commit

### Requirement: Existing Project Files Preserved

Creating the scaffold MUST NOT delete or overwrite the pre-existing contents of `openspec/`, `.atl/` or `.claude/`, except for the planned update to `openspec/config.yaml`.

#### Scenario: Scaffolding a non-empty folder

- GIVEN the folder already contains planning and tool files
- WHEN the scaffold is added
- THEN those files remain present
- AND apart from the planned configuration update their contents are unchanged

### Requirement: Accurate SDD Testing Configuration

`openspec/config.yaml` MUST record the real test, build and quality commands and tool availability, and MUST NOT report the test runner as pending. Capabilities not delivered by this change SHALL remain reported as unavailable.

#### Scenario: Configuration matches the project

- GIVEN the scaffold is complete
- WHEN a contributor runs each command recorded in `openspec/config.yaml`
- THEN each command exists and exits successfully
- AND no delivered capability is reported as pending or unavailable

### Requirement: Host Neutrality

The project MUST NOT include host-specific dependencies, configuration or APIs.

#### Scenario: Build without a hosting account

- GIVEN a machine with no hosting account, host tooling or secrets
- WHEN the contributor builds the project
- THEN the build succeeds
