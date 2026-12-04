# Developer Practices

## Project

- Stack: Astro, Tailwind, Strapi, TypeScript
- Mobile-first design
- Strapi is a headless data layer only. All presentation logic lives in Astro.
- Astro is the source of truth for content structure, routing, and rendering

## Astro Conventions

- Use content collections and `getStaticPaths` for any route-driven content
- Shared types live in `src/types/`, utilities in `src/utils/`, layouts in `src/layouts/`
- Prefer static output (`output: 'static'`) unless a page explicitly needs SSR
- Redirects: literal paths are managed in Strapi (Content Manager → Redirect), which rewrites `src/config/redirects.json` from the database on every save. The sync runs both ways, like the MDX content sync: `pnpm sync:redirects` (from `cms/`, also part of `sync:all`) mirrors the file into Strapi, creating, updating and **deleting** rows the file no longer has. A code edit to the file, a removal included, therefore reaches Strapi on the next sync — but until then the next editor save rewrites the file from the database and undoes it, so run the build-and-sync workflow right after merging one. The `destination` is stored like any link field: an own-site URL from any environment (production, staging or playground) is saved relative and slashed, so `https://staging.interledger.org/blog` becomes `/blog/`. Editors can't delete a redirect; they switch `enabled` off, which keeps it in the file but out of Astro. The server refuses every delete from an admin session; it accepts one only from an API-token request sending `x-skip-mdx-export` (`isCodeSyncRequest`). That header is caller-controlled, so any API token with Redirect delete permission can delete — not just the sync. Tokens are admin-issued. Root `redirects.ts` only loads and validates the file for `astro.config.mjs`. Any rule with a `[param]` goes in `public/_redirects`, written in Netlify syntax (`:param`, `*` in the source, `:splat` in the destination). The Netlify adapter emits a dynamic `[...rest]` destination as a literal `*`, so the redirect lands on a 404, and it appends its rules after `public/_redirects`, where they can't be ordered. `src/redirects.test.ts` enforces this. Hand-written page destinations in `public/_redirects` and `netlify.toml` end in `/`, except a bare `:splat`: the `*` keeps the request's trailing slash, so `:splat/` would redirect `/all/x/2/` to `…/2//`. The same test enforces both. File destinations (`/404.html`) and external URLs keep their form.

## Code Style

- Optimize for the next reader. Clarity over cleverness.
- Name things well — good names reduce the need for comments
- Keep functions small and focused. If a function can't be described in one sentence, it's doing too much.
- Logic functions over 50 lines are likely doing too much — suggest splitting. Astro component markup is exempt, but frontmatter should stay lean.
- Prefer early returns over deep nesting
- No magic numbers in logic — use named constants. Tailwind classes and markup content are fine inline.
- Extract repeated logic into well-named utilities
- Don't mix concerns (data fetching, transformation, rendering, side effects) in one function

## TypeScript

- Use strict typing everywhere
- Prefer compile-time errors over runtime errors
- Define shared interfaces in `src/types/` — don't redeclare shapes across files
- Type API responses from Strapi explicitly; don't trust `any`

## Styling

- Use Tailwind utility classes
- Prefer shared components and design tokens over one-off styles
- If a style pattern appears three or more times, extract it into a component
- Respect the existing design system before introducing new patterns

## Dependencies

- Before suggesting a new dependency, check if something already in the project solves it
- Only suggest actively maintained, widely-used packages
- Always suggest the latest stable version
- Flag if a dependency seems unnecessary.

## Error Handling & Edge Cases

- Always consider edge cases and error states
- Add error handling by default — don't leave happy-path-only code
- Handle empty states, loading states, and API failures gracefully
- Validate data at boundaries (API responses, user input, URL params)

## Errors as Values

Functions that can fail at runtime should return `T | Error` rather than throwing or returning `null`/`undefined`. Callers narrow with `x instanceof Error`.

The point: keep failure modes visible in function signatures, let the type checker complain when error cases aren't handled, and avoid the `catch + return null` pattern that hides real bugs behind "not found" branches.

For wrapping throwing third-party APIs (fetch, fs, JSON.parse), use `tryCatchAsync` from `src/utils/shared/tryCatch.ts` (mirrored to `cms/src/utils/tryCatch.ts` so each side imports through its own utils barrel). Inside our own code, return `T | Error` directly rather than wrapping.

Don't apply this to functions where there's no real failure mode. A `null` that means "not found" or "no value provided" stays `null`. The general rule from Code Style still applies: don't add error handling for cases that can't happen.

## Testing

- Write tests for utility functions and data transformations
- Test edge cases explicitly — empty arrays, null values, malformed input
- If a bug is fixed, add a test that would have caught it

### Two suites: `src` and `cms`

There are exactly two suites, and they are named after the folders they cover — never call either one "root":

| Suite | Config                 | Run from  | CI job     |
| ----- | ---------------------- | --------- | ---------- |
| `src` | `vitest.config.ts`     | repo root | `Test src` |
| `cms` | `cms/vitest.config.ts` | `cms/`    | `Test cms` |

`pnpm test` runs a suite; `pnpm test:coverage` runs it with coverage. They are separate CI jobs so they fail and report independently.

### Coverage

Both suites use the `v8` provider with an explicit `coverage.include`. That is deliberate: vitest otherwise reports only files a test imported, which hides untested modules and inflates the percentage. **Adding a new untested file lowers coverage** — that is the intended behaviour, not a misconfiguration.

`coverage.thresholds` gates both suites, with all four metrics set (`statements`, `branches`, `functions`, `lines`). Set all four, not just one — a file with no conditionals reports 100% branches with zero tests, so a branches-only gate enforces nothing.

Metrics are not interchangeable: `statements`/`lines` are the headline, `functions` shows what is never called at all, `branches` shows how well already-tested code is exercised. Treat a high branch score on a low-statement file as meaningless.

**Bumping thresholds.** When measured coverage for a metric is **more than 5 points above its configured threshold**, recommend raising that threshold. Leave 1–2 points of headroom below the new measurement rather than pinning it exactly — a threshold set to the current value fails the next PR that adds a file, which trains people to bypass the gate.

- Raise floors with `pnpm test:coverage --coverage.thresholds.autoUpdate`, which rewrites the config in place. **Local only** — in CI it produces a config diff nothing can commit, so the ratchet silently does nothing.
- Glob thresholds (e.g. `'src/utils/shared/**'`) are an _additional_ check, not a carve-out from the global one. Use them to lock in areas that are already well covered.
- A glob matching no files passes silently. After adding one, confirm it fires by temporarily setting it above the current value and checking the error names the glob.

## Accessibility

- Accessibility is non-negotiable
- Use semantic HTML
- Ensure keyboard navigability and visible focus states
- Add aria attributes only when semantic HTML isn't sufficient
- Consider zoom, reduced motion preferences, and screen reader behavior
- Interactive elements need accessible names and visible focus indicators

## Performance

- Watch bundle size — flag large imports
- Prefer static output
- Avoid unnecessary client-side JavaScript
- Lazy-load images and heavy components
- Optimize assets before committing
- Prefer native HTML/CSS solutions over JS when possible

## Images & the Netlify Image CDN

Image delivery has **two mutually exclusive modes**, and most image bugs come from
forgetting which one a given build is in:

- **Build-time encoder** (`scripts/optimize-images.ts`): `sharp` pre-generates
  WebP/AVIF variants into `public/img/optimized/`. Used by local `astro build`.
- **Netlify Image CDN** (`src/utils/main/imageCdn.ts`): the encoder is skipped
  and images are transformed on demand at `/.netlify/images?...`. Used on
  Netlify, and forced in CI (`pr-checks.yml` sets `IMAGE_CDN=on`).

Rules and invariants:

- **One entry point:** always resolve images through `getOptimizedImage()`
  (`src/utils/main/images.ts`). Components (`OptimizedImage.astro`,
  `ResponsiveSources.astro`, avatars, `getHeroSectionStyle`) consume its output.
  Never hand-build a `/.netlify/images` URL or an `/img/optimized/*` path.
- **The mode decision is pinned at build time.** `isImageCdnEnabled()` reads
  `IMAGE_CDN` (`on`/`off` override) else auto-detects `NETLIFY`. That result is
  frozen into the Vite `define` `__IMAGE_CDN_ENABLED__` (`astro.config.mjs`), and
  `imageCdnEnabled()` prefers the define. This is deliberate: SSR routes
  (`prerender = false`) must not re-read `process.env` per request, because
  `NETLIFY` isn't guaranteed in the Functions runtime.
- **No runtime `fs` against `public/`.** The SSR function bundle excludes
  `public/img` and `public/uploads` (INTORG-946 / ADR-008), so `getOptimizedImage`
  relies on two build-time catalogs bundled via `import.meta.glob`. Both are
  gitignored with a committed `*.stub.json` that keeps imports resolvable in
  dev/tests/non-CDN builds:
  - `src/generated/optimized-image-manifest.json` — variant catalog (build mode).
  - `src/generated/deployed-image-sources-catalog.json` — existence gate (CDN mode).
- **CDN-mode existence gating.** Because the encoder is skipped, CDN mode has no
  per-file signal, so `getOptimizedImage` gates **every** source (`/img/**` and
  `/uploads/**`) on the deployed-image-sources catalog. A source absent from this
  deploy returns the empty `OptimizedImage`, so components degrade to a plain
  `<img>` instead of a 404ing `<picture>` (browsers can't fall back from a
  404ing `<source>`, and the CMS origin is firewalled). This keeps
  `hasOptimizedVariants()` a real existence probe even in CDN mode — e.g.
  `HomepageHero` uses it to decide whether to emit the 4K hero source.
- **Uploads and the firewalled CMS.** Never reference the Strapi origin;
  absolute CMS URLs are reduced to site-relative pathnames. Uploads reach the
  repo via async git sync, so an upload rendered before the next deploy won't be
  in the catalog yet — that's the expected degrade-to-`<img>` window, not a bug.
- **`public/img` is read-only in Strapi.** It is seeded into the Media Library
  so content can use it, but git sync stages only `public/uploads`, so
  `provider.delete` (`resolveDeletableUploadPath`) refuses delete and replace
  for any `/img/` URL, with a `PolicyError` (Strapi reduces any other
  `ForbiddenError` to a bare "Forbidden", hiding the message). A delete there
  would leave the VM checkout dirty and break its next pull. Other URLs outside
  the uploads folder (old-provider rows) delete just the row. Strapi removes a bulk or folder batch with one
  `Promise.all`, so `guardBatchUploadDeletes` checks the whole batch first;
  otherwise the uploads in it would still go. Editors upload a new image
  instead; a developer removes the old file in a PR.
- **One extension allowlist.** `hasOptimizableRasterExtension` in `imagePaths.ts`
  is the single source of truth for what gets optimized, shared by the encoder,
  `resolveOptimizableSource`, and the audit's `isOptimizableRasterPath`. Extend
  it there, never at a call site: the encoder's list decides what lands in the
  deployed-sources catalog and the resolver's decides what is expected in it, so
  drift makes a deliverable image look like a missing one. GIFs and SVGs are
  excluded deliberately — transcoding a GIF (or a CDN `fm=` transform) drops
  animation, and an SVG gains nothing. They ship as-is, still edge-cached by
  Netlify's CDN, just not run through the image transform.
- **Width ladders.** `DEFAULT_CDN_WIDTHS` (capped) for ordinary images;
  `TARGET_WIDTHS` (adds 2560/3840) is opt-in for genuinely 4K sources like the
  hero. Advertising 4K widths for a small image just bills extra transforms of
  clamped, byte-identical output. A source opting into `TARGET_WIDTHS` should
  also pass `intrinsicWidth` (see `withIntrinsicWidthRung`): rungs at or above
  the intrinsic width all clamp to the same pixels, and the CDN still re-encodes
  them, so for an already-AVIF/WebP source they cost bytes and a generation of
  quality rather than saving either. The helper collapses them into one rung at
  the intrinsic width, served as the file itself when the format allows.
- **CDN URLs are final.** They already contain percent-encoded query values —
  never run `encodeURI()` over them or `%2F` becomes `%252F` and the source path
  breaks.
- **Paths are literal internally, encoded only on emission.** Both catalogs are
  built from `path.relative(PUBLIC_DIR, …)`, so `hero image.avif` carries a real
  space. That literal form is what catalog lookups and `buildImageCdnUrl`
  (via `URLSearchParams`) need, so `resolveOptimizableSource` decodes the
  pathname it gets from `new URL()` to keep both entry paths in the same space.
  Any path that then becomes a URL — the `withIntrinsicWidthRung` raw rung,
  build-mode variant and `-full` paths — must go through `encodeImageUrlPath`.
  It encodes per segment rather than using `encodeURI`, because `,` and `#`
  survive `encodeURI` and a comma alone splits one srcset entry into two. Never
  apply it to a CDN URL (see the bullet above).
- **Build-time audit.** `src/integrations/audit-image-optimization.ts` scans
  `dist/**/*.html` (CDN mode only) across four carriers — `<img>`, `<picture>`,
  inline `style="background-image:url(…)"`, and `poster` — and splits findings
  by severity. It **fails the build** on `standalone-raw`,
  `picture-without-cdn`, `raw-css-background` and `raw-poster`: each means a
  component bypassed `OptimizedImage`/`getOptimizedImage`, a code defect fixable
  from the repo tree. It **logs** `degraded-marker`, where the component did
  route through `getOptimizedImage` and the designed missing-source fallback
  fired; that is deploy state, not code, so it must not abort a deploy. Escape
  hatch for a deliberate raw image: `data-allow-unoptimized` on the tag.
  Blind spots it does not claim to cover: `url()` in emitted CSS files, `<meta
og:image>`, and SSR routes (no file in `dist`) — the success message names the
  carriers checked so a clean run is not read as a whole-site guarantee.
  Catching content that references a nonexistent image is a separate job and
  wants its own check — the marker is blind to SVGs/GIFs and to anything that
  doesn't reach prerendered HTML.
- **Rich-text images.** CKEditor stores images as Markdown, and they reach the
  page by two routes that must emit the same markup: MDX bodies via the `img`
  override in `RICH_TEXT_MDX_COMPONENTS` (`src/components/mdx/`), which every
  `<Content components>` map spreads, and HTML-string rich text via Marked's
  `image` renderer (`renderOptimizedImageHtml`), behind every `parseMarkdown`.
  A new template that renders MDX must spread the map, or its images ship raw.
  The CKEditor plugin prefixes the CMS origin onto every upload it inserts;
  the CMS document middleware strips it on save (`stripUploadOriginsInText`),
  and `src/contentUploadUrls.test.ts` fails on any that still reach the repo.
- **Single-URL contexts.** A CSS background and a `poster` cannot carry a
  srcset, so they take `getOptimizedImage(src).fullSrc` and fall back to the raw
  path — see `getHeroSectionStyle` and `VideoEmbed`. Netlify clamps to the source
  width, so requesting the top rung never upscales.
- **Validation gotcha:** `astro check` is not wired up (`@astrojs/check` isn't
  installed) and will **hang on an interactive install prompt** — don't use it.
  Validate image/SSR changes with `IMAGE_CDN=on pnpm run build`, which exercises
  the CDN path and runs the audit.

## Internal Link Validation

`src/integrations/validate-internal-links.ts` scans `dist/**/*.html` in
`astro:build:done` and reports internal links and fragments that this deploy
does not serve — warning by default, failing the build under
`LINK_CHECK=strict` (see below). It also fails every build on an internal page
link without a trailing slash (see [Trailing Slashes](#trailing-slashes)). It replaced `starlight-links-validator`, which
only ever covered the 13 Starlight `docs` pages — 0.6% of the site, and none of
the places real breakage lives.

- **Never resolve a target against a route's `patternRegex`.** `[...page].astro`
  compiles to `^(?:\/(.*?))?\/?$`, and in a JS regex `.` matches `/`, so it
  matches every path on the site. 26 of the dynamic routes are catch-alls like
  this — use one and the check passes every broken link forever, silently.
  `astro:routes:resolved` is read for exactly two things: literal SSR route
  patterns and literal redirect sources. Prerendered routes are covered by the
  files they emitted, which is an exact set.
- **Valid targets** = dist files ∪ dist index directories ∪ `redirects.ts`
  sources ∪ SSR routes ∪ the rules in `dist/_redirects`, then `netlify.toml`
  (Netlify's order; the toml rules never reach `dist/_redirects`), plus two
  small allowlists: `/robots.txt` and `/_redirects` exactly, and anything under
  `/.netlify/` or `/.well-known/`. Files are checked before rules, as on
  Netlify, and a 404 rule never counts as a resolution — `/404.html` is a real
  file, so following it would pass the link.
- **Register it last** in `astro.config.mjs`. Hooks run in array order and it
  reads files other integrations write in their own `astro:build:done` — the
  sitemap XML in particular.
- **HTML-entity-decode before splitting on `#` or `?`.** `&#38;` contains a
  literal `#`, and every `/.netlify/images` URL separates params with it.
- **Never scan `data-*`.** Over two million values, and
  `data-umami-event-link-text` holds free prose that parses as phantom schemes
  and fragments. Carriers are `href`, `src`, `srcset`, `action`, `poster`.
- **Protocol-relative `//host/path` is external**, not the internal path
  `/host/path`. Test it before the leading-slash check.
- **Self-origin absolute URLs are internal** and must be validated: `hreflang`,
  canonical are both emitted that way, and that is where a whole class of
  breakage hid.
- **Relative links resolve against the served URL.** `about-us/index.html` is
  served at `/about-us/`, and against the slashless form `new URL` drops a
  segment. `fromPathname` must stay slashless — a bare `#frag` returns it as the
  dist-index key — so `classifyHref` takes `servedWithTrailingSlash` separately.
- **Findings warn; only Force Reset fails** — slashless links aside, which
  fail every build (see [Trailing Slashes](#trailing-slashes)). Editors commit MDX straight to
  `staging` with no PR and fix most of their own broken links quickly, so
  failing every build would stop staging far more often than it would prevent
  anything reaching production — and a PR to `staging` is built merged with
  `staging`, so it would block developers on someone else's pending typo.
  `LINK_CHECK=strict` turns findings into a build failure, and only a production
  publish via `reset.yml` sets it. That gate runs **before** the force-push, so a finding
  leaves the branch untouched: Netlify is never triggered and the live site is
  unchanged rather than rolled back. Broken links therefore accumulate on
  staging as warnings and must be cleared before the next publish.
- **A rollback can outrun the check.** `verify` builds the target SHA's own
  tree, so `LINK_CHECK=strict` is inert on any commit predating the integration.
  That stays a warning, not a failure — a rollback target already ran, and
  blocking an incident rollback over its pre-existing link rot inverts the
  priority. `reset.yml` guarantees only that the skip is loud: it reports up
  front whether the SHA carries the check. Running the current validator against
  an old tree is not an option — `redirects.ts` reaches the check only through
  `astro:routes:resolved`, and the `prerender = false` routes appear nowhere in
  `dist`, so any out-of-build runner reports all ~460 redirect sources and every
  SSR route as broken. The workflow file itself always comes from the dispatch
  ref, never from the SHA being published, so a rollback never degrades the next
  run.
- **Redirect destinations are checked, and fail like any other broken link.**
  Read `route.redirect`, never `route.redirectRoute` — Astro matches the latter
  against lowercased, slashless keys, so it is `undefined` for a destination
  written with a slash. Exempt by **source**: the destination is a link target,
  so listing it would also hide direct links to that path.
- **`INTERNAL_LINK_EXCEPTIONS`** is a flat list of targets (exact match, no
  globs; each entry carries a comment saying why). An entry that stops being
  needed — its target resolves now, or nothing links to it any more — is
  reported as a warning, never a failure. It never exempts a slashless link.
- **Blind spots**, neither checked nor reported — a clean run is not a
  whole-site guarantee: `url()` in emitted CSS, `og:image` and `og:url`
  (`<meta content>` isn't scanned; `og:url` shares canonical's value, so it is
  covered indirectly), JS-generated anchors, external URLs, and anything only
  an SSR route renders.
- **`hreflang` is opt-out.** `buildCanonicalMeta` maps a slug across locales
  without knowing which pages were built, so pages whose twin may not exist pass
  `localeAlternates={false}` (see `BaseLayout`). Paginated listings past page 1
  opt out on both counts: ES carries fewer posts, and page 4 of the EN blog is
  not the translation of page 4 of the ES blog anyway. The 404 page opts out
  too: it has no ES twin.

## Trailing Slashes

Netlify serves every page at `/path/`, so a link to `/path` costs a 301. Astro
stays on `trailingSlash: 'ignore'`; the convention is kept in code and enforced
at build time.

- **Page hrefs end in `/`.** Build them with `localizeRoute` or `translatePath`,
  which return `/`, `/es/`, `/es/blog/`. Append segments with
  `joinPagePath(base, ...segments)` (`src/utils/shared/url.ts`): it drops empty
  segments and slashes the result whether or not the base ends in `/`. Never
  concatenate onto a built path.
- **Stay slashless:** translation-map keys (`buildRoutePath`,
  `normalizeBasePath`) and `getStaticPaths` params (`grantOverviewRouteParam`).
  To compare an href with the current path, strip both with
  `stripTrailingSlash`, as `Breadcrumbs` and `SiteFooter` do.
- **A file is not a page.** Put a filename after `localizeRoute('/', locale)`,
  as `GranteeIndex` does for its search index; `joinPagePath` would add a slash.
- **The guard.** `validate-internal-links` flags a page link whose path, read
  after the query and fragment are cut and before normalisation, doesn't end in
  `/`. It fails every build, whatever `LINK_CHECK` is set to — the exception to
  "findings warn". Fix it at its source; there is no exception list.
  - Why a build check, not unit tests: tests cover the helpers, but many hrefs
    never pass through one — markup, docs markdown, the Starlight sidebar,
    canonical and `hreflang`. Only the rendered HTML shows every link, and this
    validator already parses it.
  - Why fail, not warn: Strapi slashes links on save (below), so a slashless
    link can only come from Astro code or a file edited in the repo, such as the
    Starlight docs markdown, which Strapi never sees. Failing stops the PR that
    added it; warnings pile up unnoticed, which is how about half the site's
    internal hrefs ended up slashless before this check.
  - Scope: rendered HTML only, in the validator's carriers (`href`, `src`,
    `srcset`, `action`, `poster`).
  - Exempt: `/`; `/404`; files, i.e. a last segment ending in an extension
    with at least one letter, `/\.[A-Za-z0-9]*[A-Za-z][A-Za-z0-9]*$/`, so
    `report.pdf` and `episode.mp3` are files but `what-is-web3.0` is a page
    (`isFilePath` in `src/utils/shared/url.ts`, whose `FILE_EXTENSION` mirrors
    `cms/src/utils/relativeLinks.ts` — change both together); and everything the
    check already ignores (external URLs, `/.netlify/`, `/.well-known/`).
- **Blind spots.** URLs built in client-side JS and the JSON search indexes
  (`postPath` in the blog index, grantee tag links) are not checked. They are
  slashed today because they come from `getBlogPostPath` and
  `getGranteeFilterUrl`, but nothing enforces it. Nor are SSR-only routes or
  `<meta content>` (`og:url`).
- **Strapi slashes on save.** The document middleware in `cms/src/index.ts`
  runs `normalizeRelativeLinksInDocumentData` on every create and update:
  href-like fields go through `toSlashedPath`, `pathSlug`/`slug` through
  `toSlashedSlug`, and every other string through `slashInternalMarkdownLinks`,
  outside code. Navigation hrefs (`cms/src/utils/navigationLifecycle.ts`) and redirect
  destinations (`cms/src/utils/redirects.ts`) use `toSlashedPath` too. Known
  gaps: a link with a title, `[x](/foo "title")`, and a reference-style
  definition, `[x]: /foo`, are not slashed. Neither appears in content today;
  the build guard catches one that does.
- **The 404 page.** `/404` is its address, with no slash. It is EN-only — there
  is no ES 404 — and `noindex`, with no canonical, `og:url` or `hreflang`
  (`canonicalURL={null}`, `localeAlternates={false}`). Its language switcher
  points to home (`NOT_FOUND_SLUG` in `languageSwitcherHrefs.ts`). Netlify
  serves a real file before any rule, so `/404` and `/404.html` would answer
  200; the forced `404!` rules at the top of `public/_redirects` make them
  answer 404.
- **Redirect destinations** follow the rule in
  [Astro Conventions](#astro-conventions).

## The Publish Gate (future-dated blog posts and drafts)

Site changes are promoted from `staging` to production on a cadence, so a blog
post scheduled for a future launch date, or a page still in progress, must not
block unrelated promotions. On production two frontmatter fields are real
publish gates, and a gated entry is excluded from the collection entirely:

- `date` on blog posts: a post dated later than today is hidden.
- `draft: true` on every page collection except the podcast page (blog, grant,
  grant overview, report, FAQ, profile, summit, hackathon, foundation,
  fundraising). Editors set it with the **Draft** checkbox in Strapi. The CMS
  writes the key only when it is checked, and the schema defaults a missing key
  to `false`.

Staging, playground, deploy previews and local dev show everything, so upcoming
content and drafts stay reviewable.

- **One reader, no exceptions.** All page collection access goes through
  `getGatedCollection()` in `src/utils/main/gatedCollection.ts`, and blog
  access through `getBlogPosts()` (`src/utils/main/blogPosts.ts`), which wraps
  it. Never call `getCollection()` directly for a page collection: a page
  lookup, a profile grid or a listing that reads around the gate shows a draft
  on production even though its route was never built. Six readers with six
  filters is how a route set ends up disagreeing with the category pills or the
  language-switcher map, which is exactly how a scheduled post leaks. The two
  collection-agnostic callers (`getLocalizedPaths`, `buildMap`) use it too.
  `podcastPagination.ts` is the one exception: the podcast page has no draft
  field.
- **The gate cascades to translations.** Filtering each entry on its own `date`
  is not enough: `getLocalizedPaths` builds every ES route from the EN entry
  list, and nothing forces a translation to carry its original's date. A
  translation dated in the past therefore outlives a scheduled original and gets
  listed, filtered and indexed while no route exists for it — a 404 link
  (INTORG-1239). `getGatedCollection` drops any entry whose `localizes` target
  did not survive the date filter. Only inside the gated branch: a dangling
  `localizes` with the gate off is a pre-existing content bug, not this gate's
  business.
- **Drafts cascade the same way, more narrowly.** A draft original takes its
  translations with it. The draft gate only drops translations of originals it
  removed, keyed by `section` + `pathSlug` because cross-section collections
  reuse slugs across sections, so it never touches a dangling `localizes` in a
  collection with no drafts. A draft translation of a live original is dropped
  alone, and its ES route falls back to the EN content.
- **Date gate by collection name, not field shape.** `DATE_GATED_COLLECTIONS` lists
  `foundation-blog` only. `reports` also has a `date`, but it is an object
  (`{ publishDate, lastUpdated }`) — sniffing for the field would gate the wrong
  thing. An entry with no date, or an unparseable one, always counts as
  published.
- **The mode decision is pinned at build time**, the same way the image CDN's is:
  `shouldHideFuturePosts()` (`src/utils/main/publishGate.ts`) is frozen into the
  Vite `define` `__HIDE_FUTURE_POSTS__` (`astro.config.mjs`), and
  `hideFuturePosts()` prefers the define. It reads Netlify's `CONTEXT`
  (`production` gates; `branch-deploy`, `deploy-preview` and a missing value do
  not), with `BLOG_DATE_FILTER=on|off` as an explicit override. Drafts follow
  the same pattern with their own pair: `shouldHideDrafts()` frozen into
  `__HIDE_DRAFTS__`, overridden by `DRAFT_FILTER=on|off`. No per-context env
  vars in `netlify.toml`.
- **Grant report pages have no gate here.** Which reports are public is the
  Airtable sync's Live filter, so the reports are not part of
  `getGatedCollection()`. Their feature gate was removed at launch
  (INTORG-1313).
- **`BUILD_NOW` is frozen at module load.** A build starting at 23:59:50 UTC
  would otherwise gate the listing on one day and the static paths on the next,
  emitting a post's URL with nothing linking to it.
- **UTC day boundary.** A post dated `2026-09-19` goes live at 00:00 UTC — 20:00
  on the 18th US Eastern, 02:00 on the 19th SAST. `z.coerce.date()` parses
  date-only frontmatter as UTC midnight, so any other zone means a deliberate
  offset constant.
- **Nothing publishes itself.** `output: 'static'` means the gate is evaluated
  once per build: a post dated tomorrow appears at the next _production
  promotion on or after_ its date, not at midnight. This is intentional — but
  tell comms, or scheduling looks broken. Automating it would need a daily cron
  hitting a production build hook; `scheduled-content-sync.yml` runs one already,
  but only for `staging`/`playground`.
- **`date` is overloaded.** It is both the displayed/sort date and the publish
  gate. Back-dating to push a post down the listing is safe; forward-dating to
  show a nicer date now hides it. There is no separate `publishDate`, so
  "publish now, display a future date" is not possible. `draft` hides a post
  regardless of its date.
- **Links to a draft are broken links on production.** A nav entry, a body
  link or a redirect pointing at a draft resolves on staging but not in the
  production build, so the internal link check reports it, and
  `LINK_CHECK=strict` fails the Force Reset publish. That is intended: unlink
  the page or publish it first.
- **A draft summit home fails the production build.** `/summit/` and
  `/es/summit/` are fixed index routes that render the `HOME_CONTENT_SLUG`
  entry without a static path. A gated-out home would still emit a page that
  redirects to `/404`, which neither the sitemap nor the link check catches, so
  with the draft gate on the index routes throw on `resolveSummitHome`'s error.
  With it off they keep the redirect, so a missing home never blocks staging.
  A draft ES home alone is fine: it falls
  back to the EN content. Other section homes (hackathon `overview`) come from
  static paths, so a draft one just has no route, and links to it are
  reported like any other.
- **`/blog/preview` is unaffected** — it is SSR and fetches Strapi by
  `documentId`, bypassing the collection. That is the way to view a scheduled
  post on production.
- **Validation:** build twice with `BLOG_DATE_FILTER_AS_OF=<ISO date>` pinning
  the cutoff, rather than editing a post's date and remembering to revert it:

  ```bash
  CONTEXT=production    BLOG_DATE_FILTER_AS_OF=2026-09-01 IMAGE_CDN=on pnpm run build  # gated
  CONTEXT=branch-deploy BLOG_DATE_FILTER_AS_OF=2026-09-01 IMAGE_CDN=on pnpm run build  # all posts
  ```

  Then check `dist/blog/<slug>/index.html`, `dist/blog-search-index.json`,
  `dist/sitemap-*.xml` and `dist/blog/index.html` for the slug.

  For drafts, set `draft: true` on an entry and build with `DRAFT_FILTER=on`
  and then `off` (or `CONTEXT=production` / `branch-deploy`). Check that the
  page's `dist/<path>/index.html`, its sitemap entry and any listing or profile
  grid that shows it appear only in the second build.

## Airtable Sync

`scripts/import-airtable.ts` runs daily in CI (`sync-airtable.yml`), and Slack
is told only when it fails. Nobody reads the log of a run that passes.

- **Fail, never warn, on bad data.** A missing required value or an invalid
  value, required or optional, fails the whole sync, in the directory, the
  grant reports and the grantee profiles alike. An empty optional cell is not
  an error. Don't add a "warn and leave it out" path: the value then vanishes
  from the site with nobody told. This was decided with the PM after two such
  paths shipped (#766, and the one in #833). Beyond a non-blank Project Name
  and a contact name for every Project Leader, directory values are checked by
  type only, a decision of the same review: free text in Project Links is
  allowed, and `grantee.ts` skips entries that are not URLs.
- **The one exception: legacy reports.** The legacy part (Submitted Reports,
  `airtableLegacyReports.ts`) skips a bad row with a warning instead of
  failing. Its data is older and less clean, and a skipped row only drops a
  link to an external post. To keep the skips visible, the warning names each
  row by its Report Id (record ID only for an unpublished grant, because the
  log is public), and the sync pull request shows the skipped count. The
  part still fails when every row is skipped, which means a change in Airtable
  broke them all.
- **One run lists every bad record.** Each record lists all of its problems,
  each part lists all of its bad records, and `collectResults` joins the
  three parts' failures into one error. A part still stops at its first
  missing or hidden table, view or column, and checks images (and blank
  directory columns) only once every record passes.
- **The parts throw; the script catches each one.** An exception to "return
  `T | Error`" (Errors as Values): the `fetch*` functions throw, and
  `importAirtableData` wraps each part in `tryCatchAsync` so one failure
  doesn't stop the others. Converting them is a separate task.
- The site keeps the last good data until a run passes and its pull request is
  merged: the JSON is written only after every part succeeds.

## RFC Pages

The pages under `/developers/rfcs/` render `interledger/rfcs` markdown from
snapshots committed in `src/data/docs/rfcs/<id>.md`, one per entry in
`PUBLISHED_RFCS` (`src/data/docs/rfcs.ts`). The images they show are synced
too, into `src/data/docs/rfcs/images/` by their `interledger/rfcs` path, and
bundled as hashed `/_astro/` assets. Neither the build nor a visitor's browser
fetches from GitHub: a GitHub outage once blocked a production publish
(INTORG-1465), and upstream edits went live unreviewed.

- **Refresh** with `pnpm sync:rfcs`. It writes nothing unless every fetch
  succeeds, removes snapshots of RFCs no longer published, and removes images
  no RFC shows. `sync-rfcs.yml` runs it every Monday and opens a PR only when
  something changed, so upstream edits are reviewed before they ship.
- **Refuse an upstream change** by closing its sync PR unmerged. Later runs
  skip that same change (compared by `git patch-id`), and close any open sync
  PR whose content upstream no longer has. To take a refused change after all,
  run the workflow by hand with `ignore_refusal`.
- **Publish a new RFC**: add it to `PUBLISHED_RFCS`, add its page with
  `<Rfc id="…">`, and run `pnpm sync:rfcs -- <id>`. With ids, the sync fetches
  only those RFCs and deletes nothing, so upstream edits to other RFCs stay out
  of the feature PR and go through the weekly sync PR instead.
  `rfcSnapshots.test.ts` fails when the list and the snapshots don't match, or
  when a page would show an image that has no local copy.
- **Images:** an `<img>` pointing into `interledger/rfcs` (absolute raw URL or
  relative path) is served from its local copy; an image hosted anywhere else
  is left alone. A missing local copy fails the build rather than falling back
  to GitHub. Allowed types are `RFC_IMAGE_EXTENSIONS`; the sync refuses others.
- **Don't edit or format the snapshots.** They are verbatim upstream content,
  so `.prettierignore` skips them; the next sync would overwrite a hand edit.

## Block Intro and Spacing

Every content block owns its heading area and its vertical spacing (ADR-009,
`docs/decisions/009-block-intro-and-block-owned-spacing.md`).

- **One intro per block.** A block's heading, subheading and description come
  from its `intro` field (`shared.block-intro`), rendered by
  `src/components/shared/BlockIntro.astro`. Don't add a per-block `title` or
  `heading` field for the block's title, and don't render its own `<h2>` for
  it. Normalize with `normalizeBlockIntro`, and name the `<section>` with
  `blockIntroA11y`. Some headings are not a block intro and stay, for
  example the CTA strip title (inside the strip, ADR D6), the Agenda day
  heading, the InternalAdvert headline and the homepage's standalone
  LogoCarousel. The grant InfoCards `heading` and GrantFaqSection
  `title`/`subtitle` are their own fields, mapped into the intro.
- **The marker.** A block that renders an intro sets `data-intro-variant` on
  its root. It then owns its top (the intro, or the empty-intro spacer) and its
  bottom (`--block-pb`), and sits out the prose rhythm. Every `Paragraph` sets
  it too (`"paragraph"`). Spacing inside the block is padding, never margin,
  so it never collapses. The tokens (`--intro-*`, `--block-pb`, `--para-*`,
  `--media-pt`) live in `src/styles/base/variables.css`.
- **The bridge stays.** Plain Markdown and the blocks without the marker
  (such as CodeBlock, CalloutText, DonationCards, CTA buttons
  without an intro, or a Split layout in an older ratio without one) don't
  own their spacing. The bridge rules in `prose/rhythm.css` and
  `utilities/spacing.css` (`page-stack`) keep 120 on desktop between the two
  kinds. They are permanent, not a migration leftover.
- **Adding the intro to a block** touches the schema (`intro`), every
  `on['blocks.x']` populate in `cms/src/utils/contentPopulate.ts` and in the
  Strapi preview queries (`src/pages/page-preview.astro`,
  `src/pages/preview/*.astro`) (without them the intro silently drops out of
  the export or the preview), the serializer
  (`serializeIntroProp`), the sync handler (`getIntroAttr`), the component,
  and `SELF_SPACED_BLOCKS` in `src/utils/main/dynamicZoneSpacing.ts`, the
  preview's copy of the marker. `selfSpacedBlocks.test.ts` fails when that
  set and the components drift.

## Git

- Use Conventional Commits: `type(scope): description` (e.g., `feat(blog): add search filtering to index`, `fix(api): handle empty Strapi response`)
- Types: `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `chore`, `ci`
- Scope should match the area of the codebase affected
- One logical change per commit
- Branch naming: `type/short-description` (e.g., `feat/blog-search`, `fix/strapi-null-response`)
- Branch from `main` (or `develop` if applicable) — keep branches short-lived
- PR titles follow Conventional Commit format
- Add linear ID in Git PR so it's linked
- PR descriptions should explain _why_, not just _what_ — include context, decisions made, and anything reviewers should watch for

## Shared Utilities (`src/utils/`)

`src/utils/` is split into three lane buckets so the docs/main-site CSS isolation (see `src/styles/README.md` "Starlight Docs Isolation") stays visible at import time:

- `src/utils/shared/`: pure helpers safe on either side of the boundary. No project-internal runtime deps; no CSS-pulling chains.
- `src/utils/main/`: anything coupled to main-site routing, content collections, summit data, or i18 chains. The bulk of utilities live here.
- `src/utils/docs/`: Starlight-only helpers (RFC link rewriting, GitHub source-path parsing).

Rules:

- **Always check `src/utils/index.ts` before writing a new utility function**. It's the full catalog, grouped by lane and domain. Scan the relevant module if you need more detail.
- If a utility already exists, import it. Use the barrel `@/utils` for `shared/` and `main/` exports; use direct subpaths (`@/utils/docs/<name>`) for docs-only utilities, which are intentionally not re-exported through the barrel.
- If you add a new utility function:
  1. Pick the lane: `shared/` only if the helper is genuinely pure and useful on both sides; otherwise `main/` or `docs/`.
  2. Put it in the most semantically appropriate existing module within that lane, or create a new one if no good fit exists.
  3. For `shared/` and `main/`, add an explicit named export in `src/utils/index.ts` under the correct lane and group comment. `docs/` utilities stay out of the barrel.
- Inside `src/utils/`, cross-file imports use relative paths (`./foo` within a lane, `../<lane>/foo` across lanes). Never `@/utils/...` inside the utils folder itself.
- A `main/` utility importing from `docs/` is a smell: docs is the leaf, not a dependency. Reverse the direction or promote the helper to `shared/`.

## CMS Utilities (`cms/src/utils/`)

Same rules as `src/utils/` above, applied to the Strapi CMS layer. Import from `@/utils` (maps to `cms/src/*` via `cms/tsconfig.json`).

- **Always check `cms/src/utils/index.ts` before writing a new CMS utility** — it's the full catalog.
- If you add a new utility function:
  1. Put it in the most semantically appropriate existing module, or create a new one.
  2. Add an explicit named export in `cms/src/utils/index.ts` under the correct group comment.
- Files inside `cms/src/utils/` keep their internal cross-imports as relative paths — never import from `@/utils` inside the utils folder itself.
- `cms/src/api/utils.ts` is a thin convenience re-export for API lifecycle files — keep it delegating to `@/utils`, don't add logic to it.

## One pathSlug Per Page (ADR-004)

Every language serves a page at the same slug: `/about-us/` and
`/es/about-us/`. A translation's `pathSlug` and filename equal its English
original's (`localizes`); blog filenames may differ only in the date prefix.

- **Strapi** keeps the locales equal: `pathSlugLocaleSync.ts`
  (`cms/src/utils/`) moves the other locale on a rename and gives a new
  translation the English slug. Its follow-up save sends the slug and the
  shared scalar fields the editor sent (`section`; without them Strapi's i18n
  copies the old value back), so `registerDocumentValidation` skips checks of
  the whole entry for it (`isLocaleSlugFollowUp`); the slug checks still run.
  The flat-section export names every locale's file after the saved row's
  section, since Strapi copies a section change to the other locale only
  after the export, from either language. A Spanish rename exports nothing
  itself (`isEnglishFollowUpPending`): the English follow-up writes every
  locale, so no file gets the old slug with the new section. Deleting an
  English blog post re-exports its translations without `localizes`, so they
  stay, unrouted; pages and flat entries delete their translations' files.
  The field stays `localized: true`. ADR-004's Enforcement section explains
  why.
- **Repo edits** are checked by `src/schemas/translationSlugs.ts`, run by
  `src/contentTranslationSlugs.test.ts` and by `pnpm sync:mdx`, which refuses
  a mismatched translation: synced, it would rename the English entry.
- `/es/` never belongs in a slug. Strapi strips it on save, and the frontmatter
  schema rejects it.

## MDX Filenames

Every MDX file under `src/content/` is named by the Strapi lifecycle that
exports it, never by hand. The name comes from the entry's own fields, so a
file whose name does not match its frontmatter is a duplicate waiting to
happen: the next publish writes the derived name beside it, both files then map
to one Strapi entry, and `sync:mdx` refuses the whole content type
(INTORG-1237, INTORG-1132).

- **One derivation.** `cms/src/utils/mdxFilenames.ts` owns it. The page, blog
  and flat lifecycles call `mdxSubpath`/`mdxRelativePath`. Never rebuild a
  filename at a call site.
- **Four rules.** `page` keeps the pathSlug as a real path, so the tree mirrors
  the URL. `blog` is flat, prefixed with the publication date. `flat` is one
  file per entry, slashes flattened to hyphens. `flat-section` adds the section
  prefix for faqs, profiles and reports, whose pathSlug is section-relative.
- **Localized files take the English name.** A non-`en` file lives under its
  locale folder and is named after the entry it localizes (`localizes`
  frontmatter), so paths stay locale-independent.
- **The check.** `pnpm run check:mdx-filenames` (from `cms/`) compares every
  file against its derived name, and runs as its own PR job. Add `:fix` to
  rename the offenders with `git mv`. Renaming is always safe: routes come from
  `pathSlug`, never from the filename.
- **New collection?** Add it to `CONTENT_COLLECTION_NAMING_RULES` in
  `cms/src/utils/contentCollections.ts`. A test fails when that map and
  `PATHS.CONTENT` drift, so a collection cannot ship unchecked.
- **A case-only rename staled the content store, so the build evicts it.**
  Astro keeps the store in `node_modules/.astro/data-store.json` and derives
  each entry id from the lowercased filename. A rename that only changes case
  keeps the id, so the incremental sync refreshes the entry but holds the old
  `filePath` and emits it as an import specifier. macOS resolves it and Linux
  does not, so the build passed locally and failed on Netlify, which restores
  `node_modules` from its build cache (INTORG-1237). `prebuild` now runs
  `scripts/evict-content-store.mjs`, which drops the store. A cold sync and a
  warm one both measure about 0.4s, because every collection is file-based.
  `astro dev` does not run `prebuild`, so restart the dev server after such a
  rename.
- **Keep the module pure.** The check runs in a CI job that installs with
  `--ignore-scripts`, so `mdxFilenames.ts` and the script must not reach
  sharp, prettier or Strapi. That is why the script imports `../src/utils/*`
  directly instead of the `@/utils` barrel.

## When Asked to Generate Code

- Produce clean, readable, well-named, strongly typed code by default
- Suggest splitting if a function is getting long
- Flag any tradeoffs or edge cases in the implementation
- If a new dependency is needed, explain why and confirm no existing alternative exists
- Don't solve the local problem while breaking the global structure

## When Asked to Review Code

- Check for: edge cases, accessibility, performance, error handling, naming clarity, unnecessary complexity, mixed concerns, and missing types
- Be direct. Say what's wrong and why. Suggest a fix.
- Comments should be correct, necessary, and non-obvious. Flag any that just restate the code.
