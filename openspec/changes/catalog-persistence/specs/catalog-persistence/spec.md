# catalog-persistence Specification

## Purpose

Defines how MoveFit's catalog is stored in a local database and file storage: what visitors and public access may read, what they may never change, how drafts are kept, and how the application behaves when the data source fails or is not configured.

## Definitions

- **Public access**: access to the database or file storage with the credential that is safe to expose to visitors.
- **Privileged access**: access with a secret credential that bypasses public access restrictions.
- **Draft**: a stored product that is not yet published. It may be incomplete.

The terms "published product", "active variant" and "available" have the meaning given in `catalog-browsing`.

## Requirements

### Requirement: Database-Backed Catalog

The listing, category, subcategory and product detail pages MUST be served from the local database. A change to stored catalog data MUST appear on the next request, without rebuilding or restarting the application.

#### Scenario: Data change appears on the next request

- GIVEN the built application is running against the local database
- WHEN a published product's price is changed in the database and its page is requested again
- THEN the new price is shown

#### Scenario: Publication status change takes effect

- GIVEN a published product that visitors can see
- WHEN its status is changed to archived
- THEN the next listing request does not include it
- AND its URL responds as not found

### Requirement: Data Source Parity

The database source and the in-memory source MUST pass the same data source test suite. No expectation in that suite SHALL be weakened or skipped for one source.

#### Scenario: One suite, two sources

- GIVEN the data source test suite
- WHEN it runs against the in-memory source and against the database source
- THEN both runs pass the same test cases

### Requirement: Catalog Values Are Data

Options, option values, brands, subcategories, images, stock and publication status MUST be stored as data. Adding a brand, subcategory, option or option value MUST NOT require a code or schema change. The publication states MUST be exactly draft, published and archived. The three top categories MUST be stored data that navigation reads from the data source.

#### Scenario: New values appear by changing data only

- GIVEN the running application
- WHEN a new brand, subcategory, option name and option value are stored and used by a published product
- THEN the site shows them without a code change or rebuild

#### Scenario: Unknown publication state

- GIVEN a product to be stored with a status other than draft, published or archived
- WHEN it is written with privileged access
- THEN the write is rejected

### Requirement: Stored Order and Stable Identifiers

Categories, products, variants and images MUST each have a stored display position, and reads MUST follow it. Each variant MUST have an identifier that stays the same across reads and when the variant is deactivated. A variant SHOULD be deactivated rather than deleted.

#### Scenario: Stored position defines the order

- GIVEN products whose stored positions differ from their alphabetical and insertion order
- WHEN the listing is requested
- THEN the products appear in position order

#### Scenario: Deactivated variant keeps its identifier

- GIVEN a variant with a known identifier
- WHEN it is deactivated and later activated again
- THEN it has the same identifier

### Requirement: Stored Data Integrity

A variant price MUST be a whole, non-negative number of centavos, and stock MUST be a whole, non-negative quantity; other values MUST be rejected when stored. A product's subcategory, when present, MUST belong to that product's category, and a subcategory MUST NOT have subcategories of its own (one level is a working assumption). A published product that breaks a catalog rule MUST NOT be silently shown with altered data.

#### Scenario: Invalid price or stock

- GIVEN a negative or fractional centavo price, or a negative stock quantity
- WHEN it is written with privileged access
- THEN the write is rejected

#### Scenario: Invalid category assignment

- GIVEN a product assigned to a subcategory of another category, or a subcategory placed under another subcategory
- WHEN it is written with privileged access
- THEN the write is rejected

### Requirement: Draft Storage

The database MUST accept a draft with no variants, no brand, no subcategory and no images. A draft MUST NOT be visible to visitors. Visitors MUST NOT see any product without at least one active variant, whatever its status.

#### Scenario: Incomplete draft is stored and hidden

- GIVEN a draft with no variants, brand, subcategory or images
- WHEN it is written with privileged access
- THEN the write succeeds
- AND it is absent from the listing and category pages and its URL responds as not found

#### Scenario: Published status without an active variant

- GIVEN a product marked as published with no active variant
- WHEN a visitor browses the catalog or opens its URL
- THEN it is not shown and its URL responds as not found

### Requirement: Public Read Restriction

The database itself MUST limit public access to published products, their active variants and their image records. Application-side filtering MUST NOT be the only barrier. A public access read of drafts, archived products, inactive variants, or data belonging to them, MUST fail or return nothing.

#### Scenario: Hidden products cannot be read directly

- GIVEN a draft, an archived product and a published product with only inactive variants
- WHEN each is queried directly with public access
- THEN each query fails or returns nothing

#### Scenario: Hidden child records cannot be read directly

- GIVEN an inactive variant of a published product, and variants and image records of a draft
- WHEN they are queried directly with public access
- THEN each query fails or returns nothing

#### Scenario: Published data can be read

- GIVEN a published product with active variants and images
- WHEN it is queried with public access
- THEN the product, its active variants and its image records are returned

### Requirement: Exact Stock Protection

Public access MUST NOT be able to obtain exact stock quantities, including by selecting, filtering or ordering on them. It MUST still obtain whether each active variant is available.

#### Scenario: Stock read is denied

- GIVEN a variant with a distinctive stock quantity
- WHEN its stock is requested, or used as a filter or sort key, with public access
- THEN the request fails or returns nothing that reveals the quantity

#### Scenario: Availability follows stock

- GIVEN a variant with stock greater than zero
- WHEN its stock is set to zero with privileged access
- THEN public access and the product page report it as not available

### Requirement: No Public Writes

Public access MUST NOT create, change or delete any catalog record or stored image file.

#### Scenario: Every write is rejected

- GIVEN published catalog data and stored images
- WHEN an insert, update, delete or file upload, replacement or removal is attempted with public access on each kind of catalog data
- THEN every attempt is rejected or affects nothing
- AND the stored data is unchanged

### Requirement: Least-Privilege Application Access

The application MUST read the catalog with public access. It MUST NOT use a privileged credential. Privileged credentials SHALL be used only by local seed, demo and test scripts, and MUST NOT reach the visitor's browser.

#### Scenario: Application runs without a privileged credential

- GIVEN an application configured with no privileged credential
- WHEN a visitor browses the catalog
- THEN every catalog page works

### Requirement: Product Image Storage

Product images MUST be stored in the project's local file storage, and a product MUST reference zero or more of them in order. Images of published products MUST be viewable by visitors. Public access MUST NOT be able to discover the images of drafts or archived products. If an image of such a product can be opened by its URL alone, the URL MUST NOT be guessable and the limit MUST be documented.

#### Scenario: Stored image is served

- GIVEN a published product with a stored image
- WHEN its pages are opened
- THEN the stored image is shown

#### Scenario: Draft images are not discoverable

- GIVEN a draft with a stored image
- WHEN image records and stored files are listed or queried with public access
- THEN nothing identifies the draft's image

#### Scenario: Image file is missing

- GIVEN a published product whose image record refers to a file that does not exist
- WHEN its pages are opened
- THEN the pages respond normally and stay usable
- AND the image's alternative text is available

### Requirement: Data Source Failure

When the data source cannot be read, a catalog page MUST respond with HTTP status 500 and an error page in Spanish without internal details. A failure MUST NOT be reported as not found, as an empty catalog, or replaced by other data. An unknown product or category MUST still respond with 404 when the data source works.

#### Scenario: Database unavailable

- GIVEN a configured application whose database cannot be reached
- WHEN a visitor opens the listing, a category page or a product URL
- THEN the response status is 500 and a Spanish error page is shown
- AND no sample product is shown

#### Scenario: Failure versus unknown product

- GIVEN the data source works
- WHEN a visitor opens the URL of a product that does not exist
- THEN the response status is 404, not 500

### Requirement: Missing Configuration

When the data source configuration is missing, catalog requests MUST fail with an error. The application MUST NOT fall back to sample or in-memory data. The absence of configuration MUST NOT stop the build.

#### Scenario: No configuration at run time

- GIVEN a built application with no data source configuration
- WHEN a visitor opens the listing
- THEN the response status is 500 with the Spanish error page
- AND no sample product is shown

#### Scenario: No configuration at build time

- GIVEN no database and no configuration values
- WHEN the application is built
- THEN the build succeeds

### Requirement: Fictional Seed Data

The repository MUST provide seed data, including neutral images, that sets up a local database with the sample catalog. All of it MUST be fictional.

#### Scenario: Fresh database

- GIVEN a new local database
- WHEN the documented setup is run
- THEN the fictional sample catalog is browsable
- AND no demo data is present
