# Delta for catalog-browsing

## MODIFIED Requirements

### Requirement: Catalog Organization

The catalog MUST have exactly three top categories: "Suplementos", "Indumentaria" and "Accesorios". A top category MAY have subcategories; one subcategory level is a working assumption. Each product MUST belong to exactly one top category and MAY belong to one subcategory of that category. A product with no options MUST have exactly one variant. Active variants of a product MUST NOT repeat the same combination of option values.
(Previously: exactly three categories, without subcategories.)

#### Scenario: Product appears in one category only

- GIVEN a published product in "Indumentaria"
- WHEN a visitor opens each of the three category pages
- THEN the product appears on the "Indumentaria" page only

#### Scenario: Product without a subcategory

- GIVEN a published product that belongs to a top category and no subcategory
- WHEN a visitor browses that category
- THEN the product is shown there and on no subcategory page

### Requirement: Category Pages

Each category and each subcategory MUST have its own page with a stable URL that can be opened directly and shared. A top category page MUST show the published products of that category, including those in its subcategories. A subcategory page MUST show only that subcategory's published products. Both MUST use the same entry content as the listing and identify the category by name; a subcategory page MUST also identify its parent. A known category or subcategory without published products MUST show a Spanish empty message and MUST NOT respond as not found. An unknown subcategory MUST respond as an unknown category does.
(Previously: only the three categories had pages, each showing its own products.)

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

#### Scenario: Parent lists its own and descendant products

- GIVEN one published product directly in "Indumentaria" and one in each of two of its subcategories
- WHEN a visitor opens the "Indumentaria" page
- THEN all three are shown once, in the catalog's stored order

#### Scenario: Subcategory lists only its own products

- GIVEN the same products
- WHEN a visitor opens one subcategory page by its URL
- THEN only that subcategory's product is shown

#### Scenario: Empty or unknown subcategory

- GIVEN a subcategory without published products and a URL for a subcategory that does not exist
- WHEN a visitor opens each
- THEN the first shows a Spanish empty message with status 200
- AND the second responds as not found

### Requirement: Product Listing

The catalog MUST provide a listing of all published products. Each entry MUST show the product's name, its brand name when it has one, an image, its listing price and, when the product is not available, the text "Sin stock". The image MUST be the product's first image in stored order, or the neutral placeholder when it has none. A product without a brand MUST show no brand text or empty label. Each entry MUST lead to that product's detail page. The order of products MUST be the same across visits while the data does not change.
(Previously: entries had no brand and always used a placeholder image.)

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

#### Scenario: Brand and first image

- GIVEN a published product with a brand and two images
- WHEN a visitor opens the listing
- THEN its entry shows the brand name and the first image

#### Scenario: No brand, subcategory or image

- GIVEN a published product with no brand, subcategory or image
- WHEN a visitor opens the listing
- THEN its entry shows the placeholder and no brand label

### Requirement: Product Detail

Each published product MUST have a detail page with a stable URL that can be opened directly and shared. The page MUST show the product's name, brand when it has one, description, images, category, subcategory when it has one, and the price and availability of the selected variant. With several images, the page MUST show the first one initially and let the visitor view each of the others, in stored order. With one image it SHOULD show no image selection control. With none it MUST show the neutral placeholder. The price MUST be the selected variant's own price, without "Desde". Availability MUST be shown as "Disponible" or "Sin stock". An out-of-stock product MUST keep its detail page.
(Previously: one placeholder image, no brand or subcategory.)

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

#### Scenario: Image gallery

- GIVEN a published product with three images
- WHEN a visitor opens its page and chooses the third image
- THEN the first image was shown initially and the third is shown after the choice
- AND the selected variant is unchanged

#### Scenario: Optional data absent

- GIVEN a published product with no brand, subcategory or image
- WHEN a visitor opens its detail page
- THEN the placeholder is shown with no empty brand or subcategory label

### Requirement: Catalog Navigation

The home page MUST link to the catalog. The listing, category and subcategory pages MUST link to all three top categories and to the full listing. A top category page and its subcategory pages MUST link to that category's subcategories. A product detail page MUST link to its category, to its subcategory when it has one, and to the full listing. Categories and subcategories in navigation MUST come from the data source, in stored order.
(Previously: navigation covered the three categories only.)

#### Scenario: From the home page to a product

- GIVEN a visitor on the home page
- WHEN they follow links only
- THEN they can reach the listing, each of the three categories and a product detail

#### Scenario: Returning from a product

- GIVEN a visitor who opened a shared product URL
- WHEN they use the page's category link
- THEN that category's page is shown

#### Scenario: Reaching a subcategory

- GIVEN a top category with a subcategory
- WHEN a visitor opens the category page and follows the subcategory link
- THEN the subcategory page is shown, with a link back to its parent

### Requirement: Accessible Browsing

Catalog pages MUST declare Spanish as their language. All links, variant selection and image selection MUST be operable with the keyboard alone, with a visible focus indicator. Each selection group MUST expose its option name, and each value its selected and not-selectable state, to assistive technology. Each image selection control MUST have a Spanish accessible name and expose which image is selected. Changes of price and availability after a selection MUST be announced to screen readers. No state SHALL be conveyed by color alone. Every product image MUST have a Spanish text alternative that identifies the product.
(Previously: no image selection to operate.)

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

#### Scenario: Keyboard-only gallery

- GIVEN a product with several images and a visitor using only the keyboard
- WHEN they move to the image controls and choose another image
- THEN that image is shown, the selected state is exposed and focus stays visible
- AND the image's text alternative identifies the product

### Requirement: Sample Data Notice and Content

The listing, category, subcategory and product detail pages MUST show a visible notice in Spanish. All data in the repository MUST be fictional, MUST NOT use real third-party brands and MUST NOT make health or performance claims, and its images MUST be neutral placeholders. While no demo data is loaded, the notice MUST state that the products and prices are examples. While demo data is loaded, the notice MUST state that products, prices and availability are for demonstration, for example "Catálogo de demostración: los productos, los precios y la disponibilidad no están confirmados." Demo data MAY use real brands and product photos, and MUST NOT make health or performance claims.
(Previously: one sample notice; all catalog content had to be fictional with placeholder images.)

#### Scenario: Notice on catalog pages

- GIVEN the application with sample data
- WHEN a visitor opens the listing, any category page or any product detail
- THEN the sample-data notice is visible

#### Scenario: Demonstration notice

- GIVEN demo data is loaded
- WHEN a visitor opens the listing, any category or subcategory page or any product detail
- THEN the demonstration notice is visible

#### Scenario: Notice after removal

- GIVEN demo data was loaded and then removed
- WHEN a visitor opens a catalog page
- THEN the sample-data notice is shown instead of the demonstration notice

### Requirement: Sample Data Coverage

The sample data MUST include at least one published product in each top category, a product with two options, a product without options, a product whose variants differ in price, a product with no available variant, a missing option combination and an unpublished product. It MUST also include a product with a fictional brand and one without, a subcategory with a published product beside a product placed directly in its parent category, a product with several neutral images and a product without images.
(Previously: no brand, subcategory or image cases.)

#### Scenario: Behaviors can be demonstrated

- GIVEN the application with sample data
- WHEN the catalog and its sample products are reviewed
- THEN each listed case is present
