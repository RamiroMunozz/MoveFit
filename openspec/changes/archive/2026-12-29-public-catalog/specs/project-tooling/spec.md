# Delta for project-tooling

## RENAMED Requirements

### Requirement: Spanish Placeholder Home Page → Spanish Home Page With Catalog Entry

(Reason: the home page is no longer a placeholder without business features; it leads to the catalog.)
(Migration: replace the end-to-end assertions about placeholder content and the absence of links.)

## MODIFIED Requirements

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
