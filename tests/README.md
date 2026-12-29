# End-to-end tests (Playwright)

Browser tests for public visitor flows on the Astro site. Unit tests stay in Vitest (`pnpm test`); this suite is separate (`pnpm run test:e2e`).

## Prerequisites

- Node.js `>=24` and `<=24.x` (see root `package.json` `engines`)
- [pnpm](https://pnpm.io/installation) (repo uses `pnpm@10.27.0`)
- From the repo root: `pnpm install`
- Playwright browsers (once per machine / after upgrading `@playwright/test`):

```sh
pnpm exec playwright install
# CI / fresh Linux agents also need OS deps:
pnpm exec playwright install --with-deps
```

## Running tests

The suite runs against the built site in `dist/`, not `astro dev`. Build the site first:

```sh
pnpm run test:e2e:build   # IMAGE_CDN=on pnpm run build
pnpm run test:e2e
```

Run the build again after you change `src/` or content. The tests do not rebuild, so an old build gives old results.

Playwright starts `tests/utils/serveDist.mjs` on **port 1104**. The port is not 1103, so a running `pnpm start` dev server is never reused by mistake. The script serves `dist/` through `netlify dev`, so the tests see what Netlify does:

- `_redirects` rules apply, including the rules Astro adds.
- A missing page returns HTTP 404 and shows the custom 404 page.
- `/.netlify/images` URLs redirect to the source image. The script puts a small proxy in front of `netlify dev` for this. `netlify dev` encodes each image again with no cache, and on a CI runner a page with 30 images then takes longer than the test timeout. The proxy passes every other request through unchanged, and a missing source image still returns 404.

`netlify dev` does not apply the `[[headers]]` rules from `netlify.toml` or the build plugins. Those are checked on the deploy preview.

Do not start `netlify dev` without `--command`. It then runs `[dev] command` from `netlify.toml`, which rebuilds the site and overwrites `dist/`. `serveDist.mjs` passes a command that does nothing.

| Command                    | What it does                                     |
| :------------------------- | :----------------------------------------------- |
| `pnpm run test:e2e:build`  | Build the site the suite tests                   |
| `pnpm run test:e2e`        | Run the suite headlessly in all browsers         |
| `pnpm run test:e2e:ui`     | Interactive Playwright UI                        |
| `pnpm run test:e2e:report` | Open the last HTML report (`playwright-report/`) |

Useful flags:

```sh
pnpm exec playwright test --project=chromium
pnpm exec playwright test --headed
pnpm exec playwright test tests/e2e/baseline.spec.ts
pnpm exec playwright test -g "404"
```

If a server is already running at `http://localhost:1104`, local runs reuse it (`reuseExistingServer`). In CI a fresh server is always started.

## Browsers and CI

The suite runs in Chromium, Firefox and WebKit (desktop) and in `mobile-safari` (iPhone 15, WebKit). `tests/e2e/mobile.spec.ts` runs only in `mobile-safari`. It checks the menu drawer and, on one page per main template, that the content fits the screen and that text keeps the 16px side gap (`tests/utils/layout.ts`). In CI, `.github/workflows/playwright.yml` runs one job per browser on PRs to `staging` and `playground`. Each job builds the site, runs its browser and uploads `playwright-report/` and `test-results/` as the `playwright-<browser>` artifact.

A failed test keeps a screenshot, a trace and a video in `test-results/`. Open a trace with `pnpm exec playwright show-trace <path>/trace.zip`.

## What the suite covers

| Spec                  | Covers                                                                                                                                                                                                                                                                                                                                           |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `baseline.spec.ts`    | Homepage, one menu link, the 404 page                                                                                                                                                                                                                                                                                                            |
| `navigation.spec.ts`  | Every submenu link of the foundation (EN, ES) and summit menus matches its navigation JSON. A summit menu link opens its page.                                                                                                                                                                                                                   |
| `i18n.spec.ts`        | EN and ES homepages (`lang`, title, `hreflang`). The language switch on the homepage and on a content page.                                                                                                                                                                                                                                      |
| `blog.spec.ts`        | Blog listing and its next page, a post card, a post from `blog-search-index.json`                                                                                                                                                                                                                                                                |
| `mobile.spec.ts`      | `mobile-safari` only: menu drawer, layout on one page per template                                                                                                                                                                                                                                                                               |
| `a11y.spec.ts`        | axe (WCAG 2.0, 2.1 and 2.2, A and AA) on one page per template and a blog post. Serious and critical violations fail the test.                                                                                                                                                                                                                   |
| `forms.spec.ts`       | Contact and subscribe forms in EN and ES: required-field and format errors (`aria-invalid` and the accessible description), the reCAPTCHA error, success and a failed submit. Requests are intercepted and reCAPTCHA is blocked, so no test sends a real submission.                                                                             |
| `search.spec.ts`      | Blog and grantee search: a real entry from the search index is found (EN and ES), a query with no match shows the empty state, a failed index request shows the error state. A category pill (blog) and the year filter (grantees) keep the query.                                                                                               |
| `synced-data.spec.ts` | Chromium only. The speakers pages of every summit year show each speaker from the committed Sessionize file, and every speaker photo loads. The grantee directory shows each grantee from the Airtable files, and the first card shows its projects and programs. Expected values come from the files, so the next sync does not break the test. |

Page objects in `tests/pages/`: `HomePage`, `ContentPage`, `NotFoundPage`, `MainNavigation` (foundation or summit menu, opens the drawer when needed), `LanguageSwitcher` (header pills or the drawer link), `BlogIndexPage`, `BlogPostPage`, `ContactFormPage`, `SubscribeFormPage`, `BlogSearchPage` and `GranteeSearchPage`.

## Preview smoke suite

`playwright.preview.config.ts` runs `tests/preview/` against a Netlify deploy preview, in Chromium only. It checks what the static build cannot show:

| Spec                | Covers                                                                                                                                                                                      |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `redirects.spec.ts` | The first enabled rule of each `redirects.json` category, and every `public/_redirects` rule with a sample path. Netlify uses the first rule that matches, so the test does too.            |
| `headers.spec.ts`   | `X-Robots-Tag: noindex`, and each `[[headers]]` rule in `netlify.toml` on a sample file. The most specific rule wins. A rule with no file to sample is listed as a skipped-rule annotation. |
| `smoke.spec.ts`     | A missing page returns 404 with the custom page. Images load through `/.netlify/images`.                                                                                                    |

```sh
PREVIEW_URL=https://deploy-preview-<n>--interledger-org-v5.netlify.app pnpm run test:e2e:preview
```

In CI, `.github/workflows/playwright-preview.yml` waits for the preview of the PR's head commit (`tests/utils/waitForPreview.mjs` polls the `netlify/interledger-org-v5/deploy-preview` commit status), then runs the suite. It runs only for PRs from this repository: Netlify holds a fork's preview until someone approves its deploy request.

## Folder structure

```text
tests/
├── README.md           # This file
├── e2e/                # Spec files (*.spec.ts) — only these are executed
├── pages/              # Page Object Model classes
└── utils/              # Shared helpers: web server, expected values from the repo
```

`playwright.config.ts` sets `testDir` to `./tests`. Specs live under `e2e/`; Page Objects under `pages/` are not picked up as tests.

## Adding a test (Page Object pattern)

1. Prefer an existing Page Object in `tests/pages/`, or add one that owns selectors and user actions for that URL.
2. Write a thin spec in `tests/e2e/` that wires the object to assertions.

Example:

```ts
// tests/pages/BlogIndexPage.ts
import type { Locator, Page } from '@playwright/test'

export class BlogIndexPage {
  readonly page: Page
  readonly heading: Locator

  constructor(page: Page) {
    this.page = page
    this.heading = page.getByRole('heading', { level: 1 })
  }

  async goto(): Promise<void> {
    await this.page.goto('/blog/')
  }
}
```

```ts
// tests/e2e/blog.spec.ts
import { test, expect } from '@playwright/test'
import { BlogIndexPage } from '../pages/BlogIndexPage'

test('blog index loads', async ({ page }) => {
  const blog = new BlogIndexPage(page)
  await blog.goto()
  await expect(blog.heading).toBeVisible()
})
```

### Conventions

- Find elements by role, label or landmark (`getByRole`), not by CSS.
- `html` and `body` use `overflow-x: clip`, so a too-wide element never adds a scrollbar. It is cut off. Use `horizontalOverflow()`, which reads `body.scrollWidth`. `documentElement.scrollWidth` always equals the viewport.
- Never match text that editors control: MDX body text, page titles from Strapi or the navigation labels as literals. PR checks build the PR merged with `staging`, so one content edit would fail every open PR.
- Read expected values from the repo with `tests/utils/siteData.ts`: UI strings from `src/data/ui.ts`, menu entries from the navigation JSON. A test then follows the content instead of a copy of it. To pick a real blog post, use `fetchBlogIndex()` (`tests/utils/blogIndex.ts`).
- A menu panel can hold two links with the same label (a page and an external site). Match menu links on `href` and label together.
- Right after a navigation, a button can be on screen before its script runs. `MainNavigation.openDrawerIfClosed()` retries the click until `aria-expanded` is `true`. Follow the same pattern for other script-driven controls.
- If no role, label or landmark identifies an element, add a `data-testid` to the component in `src/`.
- Internal page URLs end with `/` (site convention).
- A missing page keeps the requested URL, renders the custom 404 page and returns HTTP 404. Assert both the status and the heading.
- Keep other application code (`src/`) out of E2E PRs unless the product behavior itself must change.
- Run `pnpm run format` and `pnpm run lint` before opening a PR. Target branch: `staging`.
