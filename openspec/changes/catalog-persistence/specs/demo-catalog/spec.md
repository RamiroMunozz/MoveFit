# demo-catalog Specification

## Purpose

Defines how local demo data is loaded, validated, repeated and removed so the project can be shown before the definitive catalog exists. The rules here are working assumptions, not settled user decisions.

## Definitions

- **Demo file**: the local, uncommitted file that describes the demo products and refers to their photos.
- **Demo data**: everything the load command stored, including image files.
- **Example file**: the small fictional demo file committed to the repository.

## Requirements

### Requirement: Explicit Demo Load

Demo data MUST be loaded only by a separate, explicit command. Installation, database setup, database reset and automated tests of the application MUST NOT load it. The command MUST act only on the local database and MUST refuse any other target.

#### Scenario: Normal setup has no demo data

- GIVEN a demo file exists on the machine
- WHEN the database is set up or reset with the documented commands
- THEN no demo data is present

#### Scenario: Loading a valid file

- GIVEN the local database is running and the example file is valid
- WHEN the load command is run with it
- THEN it exits successfully
- AND the file's published products are browsable

#### Scenario: Non-local target

- GIVEN configuration that points to a database that is not on this machine
- WHEN the load or removal command is run
- THEN it exits with a non-zero status and changes nothing

#### Scenario: Database not running

- GIVEN the local database is stopped
- WHEN the load command is run
- THEN it exits with a non-zero status and a clear message

### Requirement: Demo Data Stays Out of Version Control

The demo file and the demo photos MUST be ignored by version control. The repository MUST contain the loader, the definition of the file format and the example file. The example file MUST be fictional and MUST NOT need any uncommitted file.

#### Scenario: Demo files are not commit candidates

- GIVEN a demo file and demo photos in their documented locations
- WHEN the version control status is inspected
- THEN none of them are listed as candidates to commit

#### Scenario: Example works on a fresh clone

- GIVEN a fresh clone with the local database running
- WHEN the load command is run with the example file
- THEN it succeeds

### Requirement: Whole-File Validation

The load command MUST validate the whole file, including the photos it refers to, before writing anything. A file that does not match the format or breaks a catalog rule MUST be rejected with a non-zero status and a message that identifies the problem and where it is. A rejected file MUST leave stored data and files unchanged.

#### Scenario: Invalid entry after valid ones

- GIVEN a file whose first products are valid and a later one has a negative price or a repeated option combination
- WHEN the load command is run
- THEN it names the invalid product and the reason
- AND nothing is stored or changed

#### Scenario: Missing photo or file

- GIVEN a demo file that does not exist, or refers to a photo that does not exist
- WHEN the load command is run
- THEN it exits with a non-zero status, names the missing file and changes nothing

### Requirement: Repeatable Loading

Running the load command again with the same file MUST produce the same catalog, without duplicate products, variants, brands, subcategories or images. After any load, the demo data MUST match the file, so products no longer in it are removed.

#### Scenario: Load twice

- GIVEN a valid file already loaded
- WHEN the load command is run again with the same file
- THEN it succeeds
- AND the catalog has the same entries, values and order as after the first run

#### Scenario: Load an edited file

- GIVEN a loaded file from which one product is then deleted
- WHEN the load command is run again
- THEN that product is no longer in the catalog
- AND the remaining products match the file

### Requirement: Demo Replaces Fictional Data

Loading demo data MUST remove the fictional sample products, so visitors never see both together. Loading fictional data MUST be refused while demo data is present. After the demo is removed, the documented seed command MUST restore the fictional catalog. Products from any other origin MUST NOT be removed by these commands.

#### Scenario: Demo is shown alone

- GIVEN the fictional sample catalog is loaded
- WHEN a valid demo file is loaded
- THEN the listing shows the demo products and no fictional sample product

#### Scenario: Seeding over a demo

- GIVEN demo data is loaded
- WHEN the fictional seed command is run
- THEN it exits with a non-zero status and the demo data is unchanged

#### Scenario: Return to fictional data

- GIVEN demo data was loaded and then removed
- WHEN the fictional seed command is run
- THEN the fictional sample catalog is browsable again

### Requirement: Demo Removal

One command MUST remove all demo data, including its stored image files, and MUST leave all other data unchanged. It MUST NOT delete the local demo file or photos. Running it when no demo data exists MUST succeed and change nothing.

#### Scenario: Remove beside other data

- GIVEN demo data and other data, including a brand or subcategory that both use
- WHEN the removal command is run
- THEN no demo product, variant or image remains
- AND the other products and every record they use are unchanged

#### Scenario: Nothing to remove

- GIVEN no demo data is loaded
- WHEN the removal command is run
- THEN it succeeds and nothing changes

### Requirement: Demo Content

Demo data MUST contain only what the source catalog states. A product without stated sizes or colors MUST be loaded with the options it has, and none SHALL be invented. Because the source states no stock, stock MUST be an explicit demo placeholder. Descriptions MUST NOT make health or performance claims. Real brands and product photos MAY be used. The demonstration notice is defined in `catalog-browsing`.

#### Scenario: Missing options are not invented

- GIVEN a file product with no options
- WHEN it is loaded and opened
- THEN no variant selection control is shown

#### Scenario: Stock is marked as a placeholder

- GIVEN the file format definition and the example file
- WHEN a contributor reviews them
- THEN stock quantities are identified as demo placeholders

#### Scenario: Manual content review

- GIVEN a loaded demo file
- WHEN it is checked against its source before being shown
- THEN names, prices and options match the source
- AND no description makes a health or performance claim

### Requirement: Demo-Independent Tests

No automated test SHALL read the local demo file or demo photos, or need them to exist. Automated tests of the loader MUST use fictional data.

#### Scenario: Tests without a demo file

- GIVEN a checkout with no demo file or photos
- WHEN every test command is run with its documented prerequisites
- THEN the tests pass

#### Scenario: Tests with a demo file present

- GIVEN a checkout with a local demo file that is invalid
- WHEN every test command is run
- THEN the results are the same as without it
