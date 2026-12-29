# catalog-browsing Specification

## Purpose

Defines how a visitor browses MoveFit's public catalog: the product listing, category pages and product detail, with variants, prices in Argentine pesos (ARS) and availability. In this stage the catalog holds fictional sample data.

## Definitions

- **Published product**: a product marked as published that has at least one active variant. Only published products exist for visitors.
- **Active variant**: a variant that is offered to visitors. An inactive variant does not exist for visitors.
- **Available**: an active variant with stock greater than zero is available. A published product is available when at least one of its active variants is available.
- **Option**: a named choice that distinguishes variants, such as flavor, weight, size or color. A product has zero, one or two options, in a defined order.

## Requirements

### Requirement: Catalog Organization

The catalog MUST have exactly three categories, without subcategories: "Suplementos", "Indumentaria" and "Accesorios". Each product MUST belong to exactly one of them. A product with no options MUST have exactly one variant. Active variants of a product MUST NOT repeat the same combination of option values.

#### Scenario: Product appears in one category only

- GIVEN a published product in "Indumentaria"
- WHEN a visitor opens each of the three category pages
- THEN the product appears on the "Indumentaria" page only

### Requirement: Visibility of Products and Variants

Only published products SHALL be shown in the listing, category pages and product detail. A product that is not published, or has no active variant, MUST be treated as nonexistent. Inactive variants MUST NOT be shown and MUST NOT affect prices, option values or availability.

#### Scenario: Unpublished product is hidden

- GIVEN a product that is not published
- WHEN a visitor opens the listing and the product's category page
- THEN the product is not shown

#### Scenario: Product with only inactive variants

- GIVEN a product marked as published whose variants are all inactive
- WHEN a visitor browses the catalog or opens the product's URL
- THEN the product is not listed
- AND the URL responds as not found

#### Scenario: Inactive variant is ignored

- GIVEN a published product whose cheapest variant is inactive
- WHEN a visitor views it in the listing and in detail
- THEN neither the price nor the option values of the inactive variant appear

### Requirement: Product Listing

The catalog MUST provide a listing of all published products. Each entry MUST show the product's name, an image, its listing price and, when the product is not available, the text "Sin stock". Each entry MUST lead to that product's detail page. The order of products MUST be the same across visits while the data does not change.

#### Scenario: Visitor opens the listing

- GIVEN published products in several categories
- WHEN a visitor opens the listing
- THEN every published product is shown with its name, image and price
- AND each entry leads to its product detail

#### Scenario: Listing without products

- GIVEN there are no published products
- WHEN a visitor opens the listing
- THEN a Spanish message states that there are no products to show
- AND the response is not an error

### Requirement: Category Pages

Each category MUST have its own page with a stable URL that can be opened directly and shared. A category page MUST show only that category's published products, with the same entry content as the listing, and MUST identify the category by name. A known category without published products MUST show a Spanish empty message and MUST NOT respond as not found.

#### Scenario: Open a shared category URL

- GIVEN the URL of the "Suplementos" page
- WHEN a visitor opens it directly, without having visited another page
- THEN the page is titled for "Suplementos"
- AND it shows only the published products of that category

#### Scenario: Category with no published products

- GIVEN a category whose products are all unpublished or that has none
- WHEN a visitor opens its page
- THEN a Spanish empty message is shown
- AND navigation to the rest of the catalog remains available

### Requirement: Price Display in ARS

Prices MUST be shown in Argentine pesos with Argentine formatting: peso sign, "." as thousands separator, "," as decimal separator and two decimals. Prices MUST be held as whole, non-negative amounts of centavos, and the shown value MUST equal the stored amount exactly. A price that is not a whole, non-negative number of centavos MUST be rejected and never shown.

#### Scenario: Argentine formatting

- GIVEN a variant priced at 1250050 centavos
- WHEN its price is shown
- THEN it reads as 12.500,50 pesos with the peso sign

#### Scenario: Invalid price

- GIVEN a price that is negative or has a fraction of a centavo
- WHEN the catalog processes it
- THEN it is rejected

### Requirement: Listing Price

A listing entry's price MUST be derived from the product's available variants. When the product is not available, it MUST be derived from all its active variants. If the considered variants share one price, that price MUST be shown alone. If they differ, the lowest MUST be shown preceded by "Desde". A price range MUST NOT be shown.

#### Scenario: Variants with different prices

- GIVEN a product with available variants priced at 10.000 and 12.000 pesos
- WHEN it is shown in a listing
- THEN the entry reads "Desde" followed by the 10.000 pesos price

#### Scenario: All variants share a price

- GIVEN a product whose available variants all cost 8.000 pesos
- WHEN it is shown in a listing
- THEN the 8.000 pesos price is shown without "Desde"

#### Scenario: Cheapest variant is out of stock

- GIVEN a product with a 9.000 pesos variant without stock and an 11.000 pesos variant with stock
- WHEN it is shown in a listing
- THEN the 11.000 pesos price is shown without "Desde"

#### Scenario: Every variant is out of stock

- GIVEN a product whose active variants cost 9.000 and 11.000 pesos and none has stock
- WHEN it is shown in a listing
- THEN the entry reads "Desde" followed by the 9.000 pesos price
- AND it is marked "Sin stock"

### Requirement: Product Detail

Each published product MUST have a detail page with a stable URL that can be opened directly and shared. The page MUST show the product's name, description, image, category and the price and availability of the selected variant. The price MUST be that variant's own price, without "Desde". Availability MUST be shown as "Disponible" or "Sin stock". An out-of-stock product MUST keep its detail page.

#### Scenario: Open a shared product URL

- GIVEN the URL of a published product
- WHEN a visitor opens it directly
- THEN its name, description, image, price and availability are shown

#### Scenario: Every variant is out of stock

- GIVEN a published product with no available variant
- WHEN a visitor opens its detail page
- THEN the page is served with a price and "Sin stock"
- AND its option values can still be selected

#### Scenario: Product with a single default variant

- GIVEN a published product without options
- WHEN a visitor opens its detail page
- THEN no variant selection control is shown
- AND the price and availability of its variant are shown

### Requirement: Variant Selection

For a product with options, the detail page MUST let the visitor select a value for each option, showing the option's name and only values used by active variants. Selecting a value MUST update the shown price and availability to the resulting variant. A combination that exists but has no stock MUST remain selectable and show "Sin stock". An option value MAY be labeled "Sin stock" only when no active variant it can lead to is available: any variant with that value for the first option, or the variant combining it with the selected first value for the second option.

#### Scenario: Selection updates price and availability

- GIVEN a product whose variants differ in price and stock
- WHEN the visitor selects a different option value
- THEN the price and availability change to those of the newly selected variant

#### Scenario: Selecting an out-of-stock variant

- GIVEN an existing variant without stock
- WHEN the visitor selects it
- THEN its price and "Sin stock" are shown

#### Scenario: Value with stock in another combination

- GIVEN a flavor without stock in the selected weight but with stock in another weight
- WHEN the visitor views the flavor options
- THEN that flavor is not labeled "Sin stock"

### Requirement: Initial Variant Selection

When a detail page opens, the first available variant in the product's defined variant order MUST be selected. If none is available, the first active variant MUST be selected. A shared product URL is not required to preserve another visitor's selection.

#### Scenario: First variant is out of stock

- GIVEN a product whose first active variant has no stock and whose second has stock
- WHEN a visitor opens its detail page
- THEN the second variant is selected and shown as "Disponible"

#### Scenario: No variant is available

- GIVEN a product with no available variant
- WHEN a visitor opens its detail page
- THEN its first active variant is selected

### Requirement: Nonexistent Option Combinations

The page MUST always have an existing active variant selected. All values of the first option MUST be selectable. A value of the second option that does not combine with the selected first value MUST be shown as not selectable. When a change of the first value makes the selected second value impossible, the page MUST select the first available variant with the new first value, or the first active one if none is available.

#### Scenario: Missing combination cannot be selected

- GIVEN a product with variants "S / Negro", "S / Azul" and "M / Negro"
- WHEN the visitor has "M" selected
- THEN "Azul" is shown as not selectable
- AND "S" remains selectable

#### Scenario: Selection adjusts to an existing combination

- GIVEN the same product with "S / Azul" selected
- WHEN the visitor selects "M"
- THEN "M / Negro" becomes selected
- AND its price and availability are shown

### Requirement: Exact Stock Is Not Disclosed

The catalog MUST communicate only whether a variant or product is available. Exact stock quantities MUST NOT be sent to the visitor's browser, either as visible content or as page data.

#### Scenario: Inspecting what the browser receives

- GIVEN a variant with a distinctive stock quantity
- WHEN a visitor loads its detail page and the content and data received are inspected
- THEN the quantity is not present
- AND only availability is indicated

### Requirement: Not-Found Responses

A URL for an unknown category, an unknown product or a product that is not published MUST respond with HTTP status 404 and a page in Spanish that offers a way back to the catalog. The response MUST NOT reveal whether an unpublished product exists.

#### Scenario: Unknown product or category

- GIVEN no product or category matches a URL
- WHEN a visitor opens it
- THEN the response status is 404
- AND a Spanish not-found page with a link to the catalog is shown

#### Scenario: Unpublished product by direct URL

- GIVEN a product that is not published
- WHEN a visitor opens its URL
- THEN the response is the same not-found response as for an unknown product

### Requirement: Catalog Navigation

The home page MUST link to the catalog. The listing and category pages MUST link to all three categories and to the full listing. A product detail page MUST link to its category and to the full listing.

#### Scenario: From the home page to a product

- GIVEN a visitor on the home page
- WHEN they follow links only
- THEN they can reach the listing, each of the three categories and a product detail

#### Scenario: Returning from a product

- GIVEN a visitor who opened a shared product URL
- WHEN they use the page's category link
- THEN that category's page is shown

### Requirement: Sample Data Notice and Content

The listing, category pages and product detail pages MUST show a visible notice in Spanish stating that the products and prices are examples. Sample products MUST be fictional, MUST NOT use real third-party brands and MUST NOT make health or performance claims. Images MUST be neutral placeholders.

#### Scenario: Notice on catalog pages

- GIVEN the application with sample data
- WHEN a visitor opens the listing, any category page or any product detail
- THEN the sample-data notice is visible

### Requirement: Sample Data Coverage

The sample data MUST include at least one published product in each category, a product with two options, a product without options, a product whose variants differ in price, a product with no available variant, a missing option combination and an unpublished product.

#### Scenario: Behaviors can be demonstrated

- GIVEN the application with sample data
- WHEN the catalog and its sample products are reviewed
- THEN each listed case is present

### Requirement: Accessible Browsing

Catalog pages MUST declare Spanish as their language. All links and variant selection MUST be operable with the keyboard alone, with a visible focus indicator. Each selection group MUST expose its option name, and each value its selected and not-selectable state, to assistive technology. Changes of price and availability after a selection MUST be announced to screen readers. No state SHALL be conveyed by color alone. Every product image MUST have a Spanish text alternative that identifies the product.

#### Scenario: Keyboard-only variant selection

- GIVEN a product with options and a visitor using only the keyboard
- WHEN they move to an option group and choose another value
- THEN the selection changes and price and availability update
- AND the focus position stays visible

#### Scenario: Screen reader information

- GIVEN a product detail page with options
- WHEN its controls and image are inspected through the accessibility tree
- THEN each group has its option name and each value reports its state
- AND the image has a text alternative
- AND price and availability updates are announced

### Requirement: Mobile Usability

The home page and catalog pages MUST be usable on a viewport 360 CSS pixels wide: content MUST fit without horizontal scrolling, and links and variant controls used to navigate or select SHOULD be at least 24 by 24 CSS pixels.

#### Scenario: Browsing on a narrow screen

- GIVEN a viewport 360 CSS pixels wide
- WHEN a visitor browses from the home page to a product and selects a variant
- THEN no page requires horizontal scrolling
- AND every step can be completed by touch

### Requirement: Current Catalog Data

Catalog pages MUST show the catalog data as it is when the page is requested, not as it was when the application was built. Building the application MUST NOT require a database or secret.

#### Scenario: Pages are not frozen at build time

- GIVEN a production build made without a database or secret
- WHEN the build's route report is inspected
- THEN the listing, category and product detail pages are reported as rendered per request

### Requirement: Source-Independent Catalog Behavior

The behavior in this specification MUST NOT depend on where catalog data is stored. The expectations on a catalog data source MUST be verifiable by automated tests that do not depend on the current in-memory source, so another source can be verified against the same tests.

#### Scenario: Verifying a data source

- GIVEN the data source test suite
- WHEN it runs against the in-memory source
- THEN all tests pass
- AND no test relies on details specific to that source
