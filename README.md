# MoveFit

Web application for MoveFit, a store for supplements, sportswear and sports
accessories. It currently serves a Spanish placeholder home page.

## Prerequisites

- Node.js `^22.12.0 || ^24.0.0 || >=26.0.0`, with npm
- Git

No environment variables, secrets or hosting account are needed.

## Setup

```sh
npm ci
npx playwright install chromium
```

`npm ci` installs the exact versions in `package-lock.json`. The second command
downloads the browser for the end-to-end tests; run it once, and again after
upgrading Playwright.

## Commands

| Command | What it does |
|---------|--------------|
| `npm run dev` | Development server at `http://localhost:3000` |
| `npm run build` | Production build |
| `npm run start` | Serves the production build; run `npm run build` first |
| `npm run lint` | ESLint, including the domain import rule; warnings fail |
| `npm run typecheck` | Generates Next.js types, then runs TypeScript |
| `npm test` | Vitest tests, single run |
| `npm run test:e2e` | Playwright tests in Chromium |

`npm run test:e2e` builds the application and serves it on
`http://127.0.0.1:3100`, so that port must be free.

## Structure

```text
src/app/              Next.js pages, layout and styles
src/domain/           Business rules, framework-free
tests/architecture/   Vitest checks for the domain import rule
tests/e2e/            Playwright tests
openspec/             Specifications and change planning
```

## Domain import rule

A module in `src/domain`, including its subfolders, may only import `./...` or
`@/domain/...`, and the specifier must not contain `..`. Framework, UI and
infrastructure packages, Node built-ins, other aliases, `import()`, `require`,
`import x = require()`, import types and JSX are all rejected. Code outside
`src/domain` is not restricted.

`npm run lint` reports violations. See [src/domain/README.md](src/domain/README.md)
for the details and for what the rule cannot catch.
