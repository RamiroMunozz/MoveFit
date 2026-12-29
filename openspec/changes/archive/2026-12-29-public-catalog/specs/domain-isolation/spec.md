# Delta for domain-isolation

## MODIFIED Requirements

### Requirement: Dedicated Business-Rule Directory

The project MUST provide one dedicated business-rule directory. It MAY contain catalog rules. This change MUST NOT add business logic or stubs for future business rules, such as the cart or the WhatsApp order message, to it.
(Previously: the directory had to contain no business logic, including pricing.)

#### Scenario: Directory is identifiable and holds only delivered rules

- GIVEN the completed change
- WHEN a contributor consults the README and opens the business-rule directory
- THEN the location named by the README exists
- AND it contains no cart or order message logic
- AND any business logic in it belongs to the catalog
