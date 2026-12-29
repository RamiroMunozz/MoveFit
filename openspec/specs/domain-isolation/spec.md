# domain-isolation Specification

## Purpose

Keeps business rules (future cart, pricing and WhatsApp order message) independent of the application framework and infrastructure.

## Requirements

### Requirement: Dedicated Business-Rule Directory

The project MUST provide one dedicated business-rule directory. This change MUST NOT add business logic or stubs for future business rules to it.

#### Scenario: Directory is identifiable and empty of business logic

- GIVEN the completed scaffold
- WHEN a contributor consults the README and opens the business-rule directory
- THEN the location named by the README exists
- AND it contains no cart, pricing or order message logic

### Requirement: Framework-Independent Business Rules

Modules in the business-rule directory, including its subdirectories, MUST NOT import application framework, UI library or infrastructure (data store, authentication, file storage) code. The restriction MUST NOT apply to code outside that directory.

#### Scenario: Compliant module

- GIVEN a module in the business-rule directory that imports no framework or infrastructure code
- WHEN the automated boundary check runs
- THEN no boundary violation is reported

#### Scenario: Framework used outside the directory

- GIVEN a module outside the business-rule directory that imports framework code
- WHEN the automated boundary check runs
- THEN no boundary violation is reported for that module

### Requirement: Automated Boundary Enforcement

A forbidden import from the business-rule directory MUST fail an automated check that runs through a documented project command. The failure MUST identify the offending file and import.

#### Scenario: Framework import is rejected

- GIVEN a module in the business-rule directory that imports the application framework or a UI library
- WHEN the automated boundary check runs
- THEN the command exits with a non-zero status
- AND the output identifies the file and the forbidden import

#### Scenario: Infrastructure import is rejected

- GIVEN a module in the business-rule directory that imports an infrastructure client
- WHEN the automated boundary check runs
- THEN the command exits with a non-zero status
- AND the output identifies the file and the forbidden import

#### Scenario: Violation in a nested directory

- GIVEN a module in a subdirectory of the business-rule directory with a forbidden import
- WHEN the automated boundary check runs
- THEN the command exits with a non-zero status
