# Interledger.org Website

![Interledger Foundation](https://github.com/interledger/interledger.org-v5/blob/main/public/img/og-foundation.png)

This repository contains the source code for the [Interledger Foundation website](https://interledger.org), built with [Astro](https://astro.build/), [Starlight](https://starlight.astro.build/) for documentation, and [Strapi](https://strapi.io/) as a headless CMS.

It represents the **fifth major iteration** of interledger.org. For background on previous versions and the site’s evolution, see the [project wiki](https://github.com/interledger/interledger.org-v5/wiki#background).

## Table of Contents

1. [About the Project](#about-the-project)
2. [Architecture Overview](#architecture-overview)
3. [Project Structure](#project-structure)
4. [Local Development](#local-development)
5. [CI / GitHub Workflows](#ci--github-workflows)
6. [Content Workflow](#content-workflow)
   - [Content Synchronization](#content-synchronization)
   - [Content Conflict Resolution](#content-conflict-resolution)
   - [Preview functionality](#preview-functionality)
   - [Branches and Deployment](#branches-and-deployment)
   - [Environments](#environments)
7. [Contributing](#contributing)
   - [1. Editor Flow](#1-editor-flow-strapi-workflow)
   - [2. Developer Flow - Website content](#2-developer-flow---website-content-astro-content-collections)
   - [3. Developer Flow - Documentation](#3-developer-flow---documentation-starlight)
   - [Writing guidelines for developers](#writing-guidelines-for-developers)
8. [Summit Data (Sessionize Integration)](#summit-data-sessionize-integration)
   - [Overview](#overview)
   - [Syncing Data from Sessionize](#syncing-data-from-sessionize)
   - [How the Data is Used](#how-the-data-is-used)
   - [Adding a New Summit Year](#adding-a-new-summit-year)
   - [Translations](#translations)
   - [Image Handling](#image-handling)
9. [Grantee Data (Airtable Integration)](#grantee-data-airtable-integration)
10. [Developers Roadmap (Linear Integration)](#developers-roadmap-linear-integration)
11. [Image Optimization](#image-optimization)

12. [More Info](#more-info)

## About the Project

- **Astro** provides a modern static site framework for fast, flexible site building.

- **Starlight** adds a ready-made documentation system, including layouts, navigation, and styling, making it easy to write and maintain docs.

- **Strapi** is the headless CMS for content management. Custom lifecycle hooks have been added to automatically synchronize content with the Astro project.

### Styling

- The frontend styling is built using **Tailwind CSS**.
- Design tokens, utility conventions, and custom styles are documented separately: [Styles README](https://github.com/interledger/interledger.org-v5/blob/main/src/styles/README.md)

## Architecture overview

```mermaid
flowchart
    subgraph gcp["☁️ GCP VM"]
        direction TB
        appclone[("Repo Clone<br/>(running Strapi app)")]
        strapidb[("Strapi Database")]
        strapi[Strapi Admin portal]
        appclone -->|"runs from './cms' folder"| strapi
        strapi -->|"reads/writes"| strapidb
    end

    subgraph github["📦 GitHub Repository"]
        direction TB
        staging["staging branch"]
        main["main branch"]
    end

    subgraph netlify["🚀 Netlify"]
        direction TB
        preview["Preview Site"]
        stagingsite["Staging Site"]
        production["Production Site"]
    end

    editor["👤 Content Editor"]
    dev["👨‍💻 Developer"]
    feature["Feature Branch"]

    editor ==>|"Publish"| strapi
    dev ==>|"Code / Content PR"| feature

    strapi -->|"lifecycle hooks generate MDX & <br/> push via GitHub App"| staging

    appclone -.->|"sync:mdx script<br/>(after pulling staging)"| strapidb


    feature ==>|"PR (approved)"| staging
    feature ==>|"PR"| preview

    staging ==>|"Auto-build"| stagingsite
    staging -->|"PR"| main

    staging -.->|"Pulls updates when <br/> './cms' folder changes"| appclone

    main ==>|"Auto-build"| production

    classDef gcpStyle fill:#4285f4,stroke:#1967d2,color:#fff
    classDef portalStyle fill:#018501,stroke:#1967d2,color:#fff
    classDef githubStyle fill:#24292e,stroke:#000,color:#fff
    classDef netlifyStyle fill:#00c7b7,stroke:#008577,color:#fff
    classDef userStyle fill:#ff6b6b,stroke:#d63031,color:#fff
    classDef branchStyle fill:#6c5ce7,stroke:#5f3dc4,color:#fff

    class strapi portalStyle
    class appclone,stagingclone gcpStyle
    class staging,main,feature githubStyle
    class preview,production,stagingsite netlifyStyle
    class editor,dev userStyle
```

## Project structure:

```text
.
├── .github/
│   ├── workflows/
│   └── copilot-instructions.md
├── cms/        # Strapi backend
│   ├── config/              # Strapi configuration files
│   │   ├── admin.ts
│   │   ├── database.ts
│   │   ├── middlewares.ts
│   │   ├── plugins.ts
│   │   └── server.ts
│   ├── database/                      # Database files
│   │   └── migrations/
│   ├── scripts/              # e.g., sync:mdx, sync-navigation
│   ├── src/         # Astro frontend application
│   │   ├── admin/      # Admin UI customizations
│   │   ├── api/
│   │   │   ├──/{content-type}  # e.g., blog-post, foundation-page
│   │   │       ├── content-types/
│   │   │       │       ├── schema.json
│   │   │       │       └── lifecycles.ts  # MDX generation logic
│   │   │       ├── controllers/
│   │   │       ├── routes/
│   │   │       └── services/
│   │   │   └── utils.ts
│   │   ├── components/                # Reusable Strapi components
│   │   │   ├── blocks/                # Content block components
│   │   │   ├── navigation/
│   │   │   └── shared/                # Shared components
│   │   ├── serializers/               # MDX serialization logic
│   │   │   └── blocks/
│   │   ├── utils/
│   │   └── index.ts
│   └── types/                         # TypeScript type definitions
│   │   └── generated/
│   ├── .env                 # Environment variables
│   ├── .gitignore
│   ├── package.json
│   ├── pnpm-lock.yaml
│   ├── pnpm-workspace.yaml
│   ├── strapi-server.js
│   ├── tsconfig.json
│   ├── copy-schemas.js
│   └── README.md
├── public/           # Static assets (images, favicons, uploads)
│   └── uploads/      # User-uploaded media for Strapi local storage
├── src/              # Astro project
│   ├── components/    # Astro components
│   ├── config/        # JSON configs (navigation, etc.)
│   ├── content/       # Markdown/MDX content (blog, summit, docs)
│   │   ├── blog/
│   │   ├── developers/
│   │   ├── docs/
│   │   ├── foundation-pages/
│   │   └── summit/
│   ├── layouts/
│   ├── pages/       # Route pages
│   │   ├── blog/
│   │   ├── developers/
│   │   ├── summit/
│   │   ├── [...page].astro
│   │   └── index.astro
│   ├── schemas/
│   ├── styles/       # Global styles
│   ├── utils/        # Utility functions
│   ├── content.config.ts   # Astro content collections config
│   ├── env.d.ts
│   └── middleware.ts
├── .env                 # Environment variables
├── .env.example
├── .gitignore
├── .nvmrc
├── .prettierignore
├── .prettierrc
├── astro.config.mjs
├── eslint.config.js
├── netlify.toml
├── package.json
├── pnpm-lock.yaml
├── pnpm-workspace.yaml
├── README.md
├── tailwind.config.mjs
└── tsconfig.json
```

## Local Development

### Prerequisites

- [Git](https://git-scm.com/downloads) for version control
- [Node.js](https://nodejs.org/en/download) >= 24.0.0 <= 24.x.x
- [pnpm](https://pnpm.io/installation) >= 9.0.0

### Environment Setup

1. Clone the repository:

```sh
git clone https://github.com/interledger/interledger.org-v5.git
```

2. Install dependencies:

```sh
pnpm install
```

> **Note on lockfiles:** This repo has two `pnpm-lock.yaml` files:
>
> - `/pnpm-lock.yaml` — root workspace lockfile, used locally and in CI
> - `/cms/pnpm-lock.yaml` — standalone lockfile used by the GCP VM when deploying Strapi (`cd cms && pnpm install`)
>
> When `cms/package.json` changes (e.g. upgrading Strapi), regenerate **both**:
>
> ```sh
> pnpm install --no-frozen-lockfile          # from repo root
> cd cms && pnpm install --no-frozen-lockfile # for GCP deployment
> ```

3. Build and start the site:

```sh
# Build for production
pnpm run build

# Start dev server (localhost:1103)
pnpm run start
```

4. For Strapi Admin setup locally, refer to the [/cms/README.md](https://github.com/interledger/interledger.org-v5/blob/main/cms/README.md).

### 🧞 Commands

All commands are run from the root of the project, from a terminal:

| Command                              | Action                                                           |
| :----------------------------------- | :--------------------------------------------------------------- |
| `pnpm install`                       | Installs dependencies                                            |
| `pnpm run start`                     | Starts local dev server at `localhost:1103`                      |
| `pnpm run build`                     | Build your production site to `./dist/`                          |
| `pnpm run preview`                   | Preview your build locally, before deploying                     |
| `pnpm run format`                    | Format code and fix linting issues                               |
| `pnpm run lint`                      | Check code formatting and linting                                |
| `pnpm run sync:sessionize -- <YEAR>` | Fetch Sessionize data (JSON + speaker images) for a given year   |
| `pnpm run sync:airtable`             | Fetch grantee, report and profile data (JSON + images)           |
| `pnpm run sync:rfcs`                 | Snapshot the published RFCs' markdown into `src/data/docs/rfcs/` |
| `pnpm run optimize:images`           | Generate responsive WebP variants for all raster images          |

### 🔍 Code Formatting

This project uses [ESLint](https://eslint.org/) for code linting and [Prettier](https://prettier.io/) for code formatting. Before submitting a pull request, please ensure your code is properly formatted:

1. **Fix issues**: Run `pnpm run format` to automatically format code and fix linting issues
2. **Check before pushing**: Run `pnpm run lint` to verify everything passes (CI will also run this)

ESLint is configured to work with TypeScript and Astro files. The configuration extends recommended rules from ESLint, TypeScript ESLint, and Astro ESLint plugins, and integrates with Prettier to avoid conflicts.

## CI / GitHub Workflows

GitHub Actions run automatically on pull requests and branch merges.

Workflows include:

- Linting (ESLint)
- Formatting validation (Prettier)
- Build validation

Pull requests must pass all checks before merging.

Two build-time checks can fail the build on their own:

- **Internal link validation** reports internal links and fragments this deploy does not serve, including `hreflang` and canonical tags. It runs on every build, local ones included, but only **warns** — editors commit content straight to `staging` with no PR (see [Content Synchronization](#content-synchronization)), and failing there would block staging on typos they usually fix themselves. A production publish via Force Reset sets `LINK_CHECK=strict`, so broken links fail the build that publishes to production, before the branch moves. Clear the warnings before publishing. Rolling back to a SHA from before this check existed publishes without validation — the check lives in the tree being built, so `LINK_CHECK=strict` has nothing to act on. The Force Reset run warns rather than fails: a rollback target's broken links are pre-existing. A permanently unresolvable target can be exempted in `src/integrations/internal-link-exceptions.ts`, with a comment saying why. One kind of finding **fails every build**: an internal page link without a trailing slash. Netlify serves every page at `/path/`, so a link to `/path` costs a redirect. Strapi adds the slash on save, so such a link can only come from code or a file edited in the repo; fix it there, as there is no exception list for it.
- **Image optimization audit** fails when an image bypasses `OptimizedImage` and ships unoptimized. Only runs in Netlify Image CDN mode, so a plain local `pnpm build` skips it; CI sets `IMAGE_CDN=on`, and you can reproduce it with `IMAGE_CDN=on pnpm build`. Escape hatch for a deliberate raw image: `data-allow-unoptimized` on the tag.

See `CLAUDE.md` for how each check works and what it deliberately does not cover.

## Content Workflow

### Content Synchronization

**Astro is the source of truth** for site content. Strapi lifecycles and synchronization scripts keep the CMS and Astro `.mdx` files in sync.

1. **Strapi → Astro**:
   - Strapi lifecycle hooks trigger `.mdx` file **creation**, **updates**, and **deletions**.
   - Changes are automatically committed and pushed directly to the `staging` branch, where Strapi acts as a contributor.
   - When that push collides with a PR someone merged the same day, **the CMS wins** — see [Content Conflict Resolution](#content-conflict-resolution) below.

2. **Astro → Strapi**:
   - `.mdx` files are synced back into the Strapi database on a daily schedule, not on every merge — see [Content Sync Schedule](#content-sync-schedule) below.
   - Scripts like `sync:mdx` handle the synchronization.

### Content Conflict Resolution

Because Astro → Strapi only runs daily, Strapi's copy of a page goes stale the
moment a PR editing that page's `.mdx` lands on `staging`. If an editor then
saves that page, the resulting commit conflicts with the merged PR.

**Policy: CMS content wins where the two conflict.** Editors are the authority
on page copy, so a developer sweep that collides with a live edit yields.

- **Conflicting hunks only — for that save.** The rebase runs with `-X theirs`,
  which resolves the contested lines in the editor's favour. A developer change
  **elsewhere in the same file** still merges in, so a frontmatter backfill
  survives the save that collided with it.
- **But the next save of that page reverts it, silently.** Strapi writes the
  whole file from its own database, which only learns about the developer's
  change at the next daily Astro → Strapi sync. Until then any further save of
  the page drops the developer's lines again, as an ordinary fast-forward with
  no conflict and no alert. If you edit content in a PR, merge it on a day
  editors are not working on the same pages, or re-check it after the daily
  sync.
- **Existence conflicts** (a PR deletes a page an editor is editing, or the
  reverse) are also resolved toward the CMS, but **only for an editor save**.
  That resolver lives in the Strapi lifecycle hooks, and is confined to
  `src/content/` and `public/uploads/img/original`; an unresolved path outside
  them aborts the sync for a human to settle, rather than guessing. The daily
  `strapi-rebuild-and-sync` workflow does **not** resolve existence conflicts —
  it aborts the rebase, fails the run and alerts, because by then nobody is
  watching a specific page and the right answer is not mechanical.
- **Nothing is lost from history.** The rebase replays the editor's commit on
  top of the PR, so the superseded commit and its content stay reachable.
- **Overwrites by an editor save are announced.** A `⚠️ Strapi git sync
overwrote branch changes` message goes to `#frontend-team` naming the files
  and the superseded commits, because nothing lints a direct push to `staging`.
  If your PR shows up there, recover the dropped change with
  `git log -p <sha> -- <path>` and re-apply it on top of `staging`. The same
  applies when the daily workflow replays a stranded CMS commit with the same
  `-X theirs` policy: it posts `⚠️ Strapi Build and Sync overwrote branch
changes`. The workflow never pushes: Strapi is the only writer to the deploy
  branch, so the replayed commit reaches it with the next editor save. One case
  is **not** announced: the silent revert on a later save described above.

> **A note for anyone reading the code:** during a rebase git swaps the meaning
> of `ours` and `theirs` — `ours` is the branch being replayed _onto_ (the
> merged PR) and `theirs` is the commit being replayed (the editor's save). So
> `-X theirs` is the CMS-wins policy and **not** a typo. See
> `cms/src/utils/gitSync.ts`.

### Preview Functionality

- Editors can preview content from Strapi in real time before publishing.
- Page previews become available after saving content as a **draft** or after **publishing**.
- While the rest of the site is statically generated, preview pages use **server-side rendering** in Astro (`export const prerender = false` in `page-preview.astro`).
- Each content type is mapped to a corresponding preview route.

⚠️ Note: Netlify automatically generates Deploy Previews for pull requests opened against `staging` that can be accessed at: `https://deploy-preview-{PR-number}--interledger-org-v5.netlify.app/`. These previews are **frontend-only** and reflect the Astro build at that PR state.

For more information on Strapi lifecycles, synchronization scripts and preview functionality, see [/cms/README.md](https://github.com/interledger/interledger.org-v5/blob/main/cms/README.md).

### Branches and Deployment

- **`main`**:
  - Serves the live production website.
  - Merges to `main` trigger a Netlify rebuild of the production site.

- **`staging`**:
  - Serves the live staging website (deployed via Netlify).
  - Serves the Strapi Admin interface (running on the GCP VM).
  - Pushes to `staging` no longer trigger anything Strapi-related directly — the CMS rebuild and content sync both happen on a daily schedule instead. See [Content Sync Schedule](#content-sync-schedule) below.

- **`playground`**:
  - A second Strapi environment, used the same way `staging` is for testing changes without touching the shared staging instance.
  - Follows the same daily rebuild/sync schedule as `staging`.

### Content Sync Schedule

The Strapi CMS rebuild and the content sync both run once a day — for both `staging` and `playground` — instead of on every push. `sync:all` rewrites every entry it touches via Strapi's Document Service, which gives components on that entry new internal IDs even though the parent `documentId` stays stable — in production mode, Strapi's admin panel has no way to know this happened, so an editor with a page open can hit save errors if a sync lands mid-session. Batching it to once a day (instead of once per push) makes that far less likely. (Locally, `pnpm run develop` runs Strapi in watch mode, which does detect this and doesn't have the problem.)

This all lives in one workflow, `.github/workflows/scheduled-content-sync.yml`, job `rebuild-and-sync`, run separately per branch:

1. Pulls the latest commit for that branch onto the VM.
2. Rebuilds and restarts the Strapi service **only if** `/cms` changed since the last time this job ran (a manual `workflow_dispatch` run always rebuilds, so it can be used to recover from a bad prior deploy). This is the code deploy step — content types, lifecycles, plugins — not content.
3. Runs `pnpm run sync:all` in `cms/` to sync content, navigation, and media, regardless of whether a rebuild happened.

- **Schedule**: 08:00 SAST daily (`06:00 UTC` — South Africa Standard Time has no daylight saving).
- **Manual/on-demand run**: trigger `workflow_dispatch` on `scheduled-content-sync.yml` when a change needs to land before the next scheduled run — it always rebuilds and then syncs.
- **Failure notification**: posts to the `frontend-team` Slack channel if the rebuild or the sync fails.

Grantee data from Airtable is deliberately **not** part of this job — it needs no VM, no Strapi, and no systemd. It runs on its own schedule in `.github/workflows/sync-airtable.yml` and opens a pull request rather than pushing to a branch. See [Grantee Data (Airtable Integration)](#grantee-data-airtable-integration).

### Hosting Architecture

- The Astro website (production and staging) is deployed and hosted via Netlify.
- Strapi (including the Admin panel) runs on Google Cloud VM(s), one Strapi instance per environment (`staging`, `playground`).
- Each Strapi instance tracks its own branch and pulls updates when `/cms` changes are merged to it.

### Environments

- **Live website** (built from `main`): https://interledger-org-v5.netlify.app/
- **Staging website** (built from `staging`): https://staging--interledger-org-v5.netlify.app/
- **Strapi admin** (controlled via `staging`): https://strapi-admin.interledger.org/

## Contributing

Content can be added in two main ways:

- **Editor workflow (via Strapi Admin)**
- **Developer workflow (via Astro `.mdx` files)**

The developer workflow also includes adding and maintaining documentation.

There are **three contribution paths**, depending on your role and the type of content.

### 1. Editor flow (Strapi workflow)

- Editors create pages and blog posts via **Strapi Admin**.
- Each content type in Strapi has lifecycles configured to **generate/update/delete `.mdx` files in the Astro project** automatically.
  - Example: Creating a foundation page writes MDX under `src/content/foundation-pages/` using **nested folders from the full path slug** (see below): English uses the last segment as the filename; localized pages are written under the collection-level `/{locale}/` directory with the nested slug folders beneath it.
- Content changes are automatically committed and pushed to the `staging` branch by the GitHub App `Interledger Strapi`.

⚠️ Note: Strapi is set up to be a contributor to our code base. When editors use the Strapi interface to make changes, Strapi's lifecycle hooks make commits to the `staging` branch on behalf of the editors.

#### Content Management Documentation

All documentation for working with website content is available in [the wiki](https://github.com/interledger/interledger.org-v5/wiki). Please refer to the wiki for:

- Content creation and editing guidelines
- Adding blog posts and podcast episodes
- Managing multilingual content
- General site-building philosophy

### 2. Developer flow - Website Content (Astro Content Collections)

Developers can add multiple types of content directly to the repository. Each content type has a specific folder and naming convention.

Astro automatically picks up these files, registers them in the appropriate content collection, and generates the correct routes using the associated templates.

#### Content paths vs URL routes

This project has two related but separate pieces of configuration:

- Filesystem content paths: where MDX files live under `src/content/...`
- URL route bases: where those collections are exposed under `src/pages/...`

These should not be treated as interchangeable.

Examples:

- `src/content/foundation-pages` maps to site routes at `/...`
- `src/content/foundation-blog-posts` maps to `/blog/...`
- `src/content/summit-pages` maps to `/summit/...`

The main source files for this setup are:

- `src/content.config.ts`
  Defines Astro collection ids such as `'foundation-pages'`, `'foundation-blog'`, and `'summit-pages'`.
- `src/utils/main/paths.ts`
  Defines filesystem paths and folder names used to load content from disk.
- `src/utils/main/routes.ts`
  Defines `ROUTE_BASES`, the URL base path for each content collection. Use this when building links, language-switcher URLs, or other route-aware behavior.
- `src/utils/main/static-paths.ts`
  Builds localized static paths for collection-backed routes. EN is canonical; ES routes may render EN content when no ES translation exists.
- `src/utils/main/i18.ts`
  Centralizes locale definitions and language-switcher ordering.

Rule of thumb:

- If you are working with folders or files on disk, use `src/utils/main/paths.ts`
- If you are working with browser URLs or route generation, use `src/utils/main/routes.ts`
- Internal page links end in `/`. Build them with `localizeRoute` or `translatePath`, and add path segments with `joinPagePath` rather than string concatenation. Route params and translation-map keys stay without the slash.

In Astro `<script>` tags or hydrated browser components, use `@/utils/main/client`.
In `src/content.config.ts`, import collection constants from
`@/utils/main/contentCollections`, not the broad `@/utils` barrel.

When adding a new localized collection or changing route structure, review all of the files above together. They form the core configuration for how content is loaded and how URLs are generated.

**Foundation Blog posts**

- Location: `src/content/foundation-blog-posts`
- Localizations: `src/content/foundation-blog-posts/{locale}`
- Filename format: `YYYY-MM-DD-slug.mdx`

Used for: all blog content — foundation news and updates, thought leadership, grantmaking, and technical/engineering deep dives. The former developers/tech blog was merged into this collection (INTORG-691); tech posts carry the `Engineering` category.

**Foundation Pages**

- Location: `src/content/foundation-pages`
- Localizations: `src/content/foundation-pages/{locale}/{parent...}/` (see path slug rules below)
- Filename: last segment of the full path slug + `.mdx` (nested segments become parent directories)

Used for: Static foundation pages such as About, Policy & Advocacy, Team, Grants, etc.

**Summit Pages**

- Location: `src/content/summit-pages`
- Localizations: same nesting pattern as foundation pages
- Filename: last segment of the full path slug + `.mdx`

Used for: Summit landing pages, schedules, speaker lists, event resources.

#### Foundation & Summit routes: **Full Path Slug** (`pathSlug`)

In Strapi this is a **single field** (“Full Path Slug”): the **full URL path of the page**, **starting and ending with a slash**, like every other link field. Strapi adds missing slashes on save. The same value is stored in MDX frontmatter as `pathSlug`. Routing compares slugs without their surrounding slashes, so `about-us` and `/about-us/` are the same page.

Examples:

| `pathSlug` (frontmatter / Strapi) | Public URL              |
| --------------------------------- | ----------------------- |
| `/about-us/`                      | `/about-us/`            |
| `/grant/grant-for-web/`           | `/grant/grant-for-web/` |

**On disk (English):** trim the surrounding slashes and split `pathSlug` on `/`; all segments except the last are folders; the last segment is the filename.

- `/about-us/` → `foundation-pages/about-us.mdx`
- `/grant/grant-for-web/` → `foundation-pages/grant/grant-for-web.mdx`

**Localized pages** live under one collection-level locale folder, with nested path segments after it (e.g. `foundation-pages/es/grant/…mdx` for Spanish).

**Example (nested grant page):**

```yaml
---
pathSlug: '/grant/grant-for-web/'
---
```

→ public URL: `/grant/grant-for-web/`

**Key rules:**

- `pathSlug` is **required** on all foundation and summit pages (the build will fail without it).
- Write `pathSlug` with a leading and a trailing slash. Parsing strips them for routing, so a legacy bare value still resolves to the same page.
- There is **no separate `path`** field in Strapi or frontmatter for these types; use one multi-segment `pathSlug` for nested URLs.
- If `pathSlug` is omitted from frontmatter (not allowed for a valid build), sync tooling may derive a default from the **filename** (without extension and without any `YYYY-MM-DD-` date prefix); nested URLs should use explicit folders + filename that match the intended `pathSlug`, or set `pathSlug` in frontmatter.

**⚠️ Important (Schema Validation)**

- Use correct frontmatter for each content type.
- Follow the required schema — **invalid metadata will break the build**.
- See:
  - `src/schemas/content.ts`
  - `src/content.config.ts` <br/>
    to understand the required schema and validation rules for each content collection.

#### Blog metadata and categories

Each blog post includes frontmatter at the top of the file (title, description, date, authors, etc.), including a `categories` field used for filtering on the blog index.

Please **only use the existing, approved categories** unless you have aligned with the tech + comms team on adding a new one. This helps keep the category filter focused and avoids fragmentation.

**Current categories:**

- Community
- Engineering
- Grantmaking
- Interledger Technology
- News
- Policy and Advocacy
- Thought Leadership

If you believe your post needs a new category, propose it in your PR description or in the `#tech-team` Slack channel so we can decide whether to add it and update this list.

### 3. Developer flow - Documentation (Starlight)

Documentation pages are managed via Starlight.

Docs live in `src/content/docs`.

Starlight looks for `.md` or `.mdx` files in the `src/content/docs/` directory. Each file is exposed as a route based on its file name.

RFC pages under `src/content/docs/developers/rfcs/` are a small exception. Each one renders the markdown of an `interledger/rfcs` RFC through `src/components/docs/Rfc.astro`, from a snapshot committed in `src/data/docs/rfcs/`, with the images it shows in `src/data/docs/rfcs/images/`; neither the build nor the page fetches from GitHub. To refresh the snapshots, run `pnpm run sync:rfcs` (or `pnpm run sync:rfcs -- <id>` for one RFC). A weekly workflow does the same and opens a pull request when an RFC changed. Internal RFC-to-RFC links are rewritten so the rendered docs point at local Starlight routes instead of upstream `.md` source paths.

Write internal links in docs markdown with a trailing slash (`[Get involved](/developers/get-involved/)`); a link without one fails the build. Strapi never sees these files, so nothing adds the slash for you.

Static assets, like favicons or images, can be placed in the `public/` directory. When referencing these assets in your markdown, you do not have to include `public/` in the file path, so an image would have a path like:

```md
![A lovely description of your beautiful image](/img/YOUR_BEAUTIFUL_IMAGE.png)
```

For more information about the way our documentation projects are set up, please refer to our [documentation style guide](https://interledger.net/#docs-site-building).

#### Developer Contribution Requirements

- Add `.mdx` content in Astro.
- Open PRs against `staging`.
- Use frontmatter correctly — invalid metadata will break the build.
- Run `pnpm run build` and `pnpm run format` before PR.
- The PR must undergo review and pass all checks before it can be merged.

Consult **Writing Guidelines for Developers** below for more details on content structure, metadata, tags, and blog formatting.

### Writing guidelines for developers

**Goal:** Educate, drive adoption, and grow strategic influence.

**Typical Target Audience:**

- Technically-inclined users interested in Interledger development.
- Technically-inclined users interested in financial services technologies, innovations, or developments.
- Users keen on topics like APIs, data analytics, metrics, analysis, and quantitative assessment for digital networks.
- Users interested in privacy and related technologies.

**Possible Content Framework:**

If you're unsure how to structure your writing, you can use this as a guide.

- Introduction / main point
- Context - Interledger’s perspective / stance / commitment on the topic being written [broader categories like privacy, metrics for growth, Digital Financial Inclusion etc.]
- The Challenge (or) The Problem
- The Solution
- The How / implementation
- Roadmap - short-term / long-term
- Note: A call to action (CTA) will be included automatically at the bottom of every post.

Ideal Word Count: Between 1,000 and 2,500 words, with links to relevant documents/pages for a deeper understanding.

#### Getting Started

Discuss Ideas: Before starting, share your blog post ideas with the tech team to ensure alignment and awareness.

Copy the Template: Begin your draft using [this Google Doc template](https://docs.google.com/document/d/1L7vzsYORg9xmf72ljTdmyekpq2vJ7eQZ9atM2uAXgUM/edit?usp=sharing) to maintain a consistent format.

**Review Process**

Initial Reviews:

- Once your draft is ready, request specific reviewers or ask for feedback on the `#tech-team` Slack channel.
- Incorporate feedback and refine the blog post.

Finalizing:

- When the draft is stable, create a pull request in the [interledger.org](https://github.com/interledger/interledger.org-v5) GitHub repo against `staging`.
- Please add links where appropriate so people can easily click to learn more about the concepts you reference.
- Include all images used in the post in the PR.
- No-one is expected to know the ins and outs of Astro (the framework that powers our site), so please tag someone in the frontend team as a reviewer to ensure everything Astro-related is in order.
- The PR will be reviewed by the frontend team before being merged into `staging`.

#### Working with Visuals

- If you need an illustration, submit a design request in advance to Madalina via the `#design` Slack channel using the design request form.
- Before uploading images to GitHub, run them through an image optimizer such as [TinyPNG](https://tinypng.com/).
- Ensure images are appropriately sized; feel free to ask Madalina or Sarah for assistance.

#### Publishing Your Blog Post

- Note: Merging the pull request will **not** publish the blog post immediately. Changes from `staging` are merged into `main` twice a week.
- Ensure the publishing date in the blog post frontmatter matches the intended release date.
- Check with Ioana to confirm the publishing date and keep a consistent posting schedule. Ioana will also handle social media promotion.
- Run `pnpm run build` locally to verify that the page builds correctly.
- Run `pnpm run format` and `pnpm run lint` to format your code and check for any issues before creating a pull request.

## Summit Data (Sessionize Integration)

### Overview

The Interledger Summit has taken place annually since 2022. Each edition has its own pages on the website — sessions(talks), speakers, and their individual detail pages — all scoped by year (e.g. `/summit/2024/speakers`, `/summit/2024/talks`).

All summit data originates from **Sessionize**. A sync script fetches that data and stores it locally in the project as JSON files. Utility functions then read those files to populate Astro components and generate all summit-related pages for every year automatically.

### Syncing Data from Sessionize

Run the following script to fetch summit data for a given year:

```sh
pnpm run sync:sessionize -- <YEAR>
```

Example:

```sh
pnpm run sync:sessionize -- 2022
pnpm run sync:sessionize  # defaults to currentSummitYear
```

**What is does:**

- Defaults to `currentSummitYear` if no year is provided
- Downloads speaker and talk data into:
  - `src/data/sessionize/{YEAR}-speakers.json`
  - `src/data/sessionize/{YEAR}-talks.json`
- Downloads speaker images into:
  - `public/sessionize-speakers/img/{YEAR}`
- Clears the image folder before downloading
- Validates the year against the allowed `YEARS` list

### How the Data Is Used

Once the JSON files are in place, two utility files handle all data access and page generation — no manual wiring is needed.

`extractSessionize.ts`

Responsible for:

- Reading local Sessionize JSON files
- Normalizing data into internal types (Talk, Speaker, etc.)
- Linking talks and speakers
- Handling translations
- Generating local image paths for speakers and adding a fallback image when missing

`summit-talks-speakers.ts`

Responsible for connecting processed data to Astro routing.

It generates:

- Paginated listing pages
  - Talks → `/summit/{year}/talks`
  - Speakers → `/summit/{year}/speakers`
- Dynamic detail pages
  - Talk pages → `/summit/{year}/talks/{talk-title}`
  - Speaker pages → `/summit/{year}/speakers/{speaker-name}`

All of these functions iterate over every year in the `YEARS` list automatically, so new summit data is picked up without any changes to page templates.

### Adding a New Summit Year

1. Add a new entry to `sessionizeApiMap` in `src/utils/main/sessionize.ts`, using the summit year as the key (e.g. `'2026'`) and the corresponding Sessionize API URLs as values:

```typescript
  '2026': {
    speakersUrl: 'https://sessionize.com/api/v2/.../view/Speakers',
    talksUrl: 'https://sessionize.com/api/v2/.../view/Sessions'
  }
```

- `YEARS` and `currentSummitYear` will update automatically — no other changes needed.

2. Run the script `pnpm run sync:sessionize` to fetch data and images for the new summit.

**After syncing, it is recommended to check:**

- That the fields in the new JSON files match those from previous years. In practice, they have always matched, but it is a good habit to verify.
- The hardcoded IDs used for translations (see [Translations](#translations) below), in case Sessionize has changed them.

### Translations

From 2025 onwards, summit content includes Spanish translations. These are stored by Sessionize inside a `questionAnswers` array, present on both speaker and talk objects, using a structure like:

```json
{
  "id": 114105,
  "answer": "Título en español"
}
```

The following IDs are hardcoded in `src/utils/main/extractSessionize.ts`:

| Constant         | ID     | Used for                                   |
| ---------------- | ------ | ------------------------------------------ |
| SPANISH_TITLE_ID | 114105 | Spanish title of a talk                    |
| SPANISH_DESC_ID  | 114099 | Spanish description of a talk              |
| SPANISH_BIO_ID   | 114100 | Spanish bio of a speaker                   |
| TRANSLATION_ID   | 107734 | Available translation languages for a talk |

When importing data for a new summit, verify that these IDs have not changed in the Sessionize export. If they have, update the constants in `extractSessionize.ts` accordingly.

#### Adding Support for a New Language

To add a new language to the Sessionize data pipeline:

1. Add the locale code to `SESSIONIZE_SUPPORTED_LOCALES` in `src/types/summit.ts`:

```typescript
export const SESSIONIZE_SUPPORTED_LOCALES = ['es', 'fr'] as const
```

2. Update the utility functions in `src/utils/main/extractSessionize.ts` to extract the new language's fields from `questionAnswers`, following the same pattern used for Spanish. Each function should add a new key to the returned translations object (e.g. `fr: { title, description }`) alongside the existing `es: {}` entry. You will also need to add the corresponding Sessionize question IDs as constants (same as `SPANISH_TITLE_ID`, `SPANISH_DESC_ID`, etc.).

### Image Handling

- Speaker images are downloaded locally during sync
- Stored under:
  `public/sessionize-speakers/img/{YEAR}/`
- Filenames are generated using a slugified speaker name
- If no image is available, a fallback is used:
  `public/sessionize-speakers/img/no-photo.svg`

## Grantee Data (Airtable Integration)

To make the work funded through Interledger Foundation grants easier to explore, the website publishes grantee data from Airtable. One sync script reads four tables and writes one committed JSON file for each:

| File in `src/data/airtable/` | Airtable table        | Which records                       | Rendered by                                 |
| ---------------------------- | --------------------- | ----------------------------------- | ------------------------------------------- |
| `grantee-data.json`          | **Projects**          | marked **Published on Website**     | `/grant/grantee-directory`                  |
| `grant-reports.json`         | **Published Reports** | **Live**, on a directory grant      | `/grant/grantees/<slug>/reports/<report>`   |
| `grantee-profiles.json`      | **Grantees**          | a grantee with a directory grant    | no page yet                                 |
| `legacy-grant-reports.json`  | **Submitted Reports** | a report link, on a directory grant | report links on the grantee directory cards |

Report images and grantee logos are downloaded into `public/img/grantee-reports/` and `public/img/grantee-profiles/`, and committed with the JSON.

When the data changed, `pnpm sync:airtable` also writes the day into `last-updated.json`. This applies to a run from the workflow and to a run by hand. The grantee directory shows it as "Last updated" under the grant amount caveat. A run with no changes leaves it alone, so the date tells when the published data last changed, not when the sync last ran.

### Syncing Data from Airtable

Run the script by hand, locally or to preview a change before the next scheduled run:

```sh
pnpm run sync:airtable
```

Every table is read by field ID, so editors can rename a column in Airtable without changing the output. The four files are written only when all four parts pass, Prettier-formatted, so they are lint-clean and a manual run and an automated one produce byte-identical output. Images no record uses any more are then deleted.

**Grantee directory** (`grantee-data.json`):

- Fetches records from the **Projects** table using a configured view, which sets which rows are read and in what order
- Keeps only records marked **Published on Website**
- Writes only the columns the site renders (`GRANTEE_FIELDS`), and only while they are visible in the view, so hiding a column in Airtable takes it off the site. Any other visible column is named in the log and never written
- Resolves linked **Project Leader** IDs into contact names from the **Contacts** table
- **Project Name** is the only required column. Values are written as Airtable sends them; `grantee.ts` trims them when it reads the file

**Grant reports** (`grant-reports.json`):

- Fetches the **Published Reports** table through its public view, and keeps only reports whose **Publication Status** is **Live**. The sync checks the status itself, so a change to the view cannot publish a draft
- Keeps only reports of grants in the directory, before any check. A grant left out of the directory is left out on purpose, and a check error would name the report in the public log. The log gives a count only
- Required: **Published Date**, and the lookups **Project Name**, **Report Type**, **Report Num**, the grant record and **Project id** (exactly one value of digits). The lookups come from the submission, so this part never reads the **Submitted Reports** table or its private fields
- Every content field can be empty: the five text sections, the license, the output types, the technologies and the images. An empty section or fact is left off the page
- The reporting period dates can both be empty, but not only one of them, and the start must not be after the end
- Each report gets its grantee's slug from **Grantees**, through the grant, for its URL: `/grant/grantees/<slug>/reports/<project id>-<interim|final>-<number>`, for example `20260504-interim-1`
- An image's description is its alt text. An image without one is published with `alt=""`, as decorative
- No Live report at all is valid

**Legacy grant reports** (`legacy-grant-reports.json`):

- Fetches **Submitted Reports** through its public view (`Submitted Reports - PUBLIC - LIVE ON WEBSITE`). The rest of that table is private
- Reads **Legacy Public Progress Report** (the link to the older report, mostly on the community forum), **Projects**, **Report type** and **Report Num**, and keeps only reports of grants in the directory
- The data is older and less clean, so a bad row is skipped with a warning that names its record ID, plus its Report Id when the grant is published, never its link, and does not fail the sync: a cell with two links or extra text, a value that is not an `http` or `https` link, or a row with no project or two projects. Two rows for one report with the same link count once. With different links, the report is skipped until Programs remove the extra row

**Grantee profiles** (`grantee-profiles.json`):

- A grantee gets a profile only when at least one of its **Grants** is in the directory, and **Grants** keeps only those grants. This runs before any check, for the same reason as the reports. The log gives a count only
- Every field the sync reads is public for such a grantee. The rollups over all grants (**Grant Count**, **Total Committed**, **Published Reports** and **Thematic Tags**) are not read, because they include grants the site does not publish
- Required: **Name**, **Slug** (lowercase letters, numbers and single hyphens, since it becomes a URL segment) and **Grantee Type** (Organisation or Individual)
- Optional: **Formerly Known As**, **Description**, **Country**, **Website**, **X / Twitter**, **LinkedIn**, **Bluesky** and **Social Web** (links must be `http` or `https` URLs, so a fediverse handle such as `@name@example.social` fails the sync) and **Logo**
- The logo has no alt text: the grantee's name shows next to it

**Images** (report images and logos): each image field holds at most one file, of type JPEG, PNG, WebP or AVIF and at most 50 MB. The sync removes its metadata, limits its longest side (2,400 px for a report image, 1,024 px for a logo), encodes it as WebP and stores it under one folder per record. A later run reuses the stored file.

**Failures:** the sync never leaves out bad data with only a log warning, because nobody reads the log of a run that passes. The one exception is the legacy grant reports (see above): a bad row is skipped, named in the log (by Report Id for a published grant, by record ID otherwise, because the log is public), and counted in the sync pull request. That part fails only when every row is skipped. A renamed column or an unused visible column is not bad data, so it is only logged. The sync fails, and writes no JSON file, on:

- a missing required value, in the directory, or in a report or profile of a directory grant
- an invalid value, required or optional: a value of the wrong type, a formula error (`#ERROR!`, `NaN`), a profile link that is not an `http` or `https` URL, or a bad slug. Directory values are checked by type only, so free text in **Project Links** is allowed; `grantee.ts` skips any entry that is not a usable URL
- a **Project Leader** linked to a contact with no name
- two grantees with the same slug
- a report whose grant belongs to no grantee, or to more than one
- two Live reports with the same **Project id**, report type and number, which would share a URL: a resubmission that was published twice
- an image that breaks the rules above, or fails to download or convert
- a table, view or column it reads that was deleted, a field the reports or profiles need that is hidden in the view, or a view that is no longer a grid view
- in the directory: **Project Name** hidden in the view, no published record, or a rendered column with no value on any published record (the column was emptied, or its formula returns a blank value in every row)
- no grantee with a directory grant

An empty optional cell is not an error. One failure lists every bad record in the directory, report and profile tables, so programs can fix them in one pass. Three kinds of problem still hide others until the next run: a missing or hidden table, view or column stops its part before any record is read; images, like the directory's blank-column check, are checked only once every record passes; and reports are linked to grantees only when the profiles pass, because the slug comes from them. The site keeps the last good data until a run passes and its pull request is merged.

A failed run can still store new images for the parts that passed. In CI they are discarded with the runner. After a failed local run they show as untracked files under `public/img/`; discard them, or keep them, since the next passing run reuses them or deletes those no record needs.

**Requirements:**

- `AIRTABLE_API_TOKEN` must be set in your environment (see `.env.example`)
- In CI the token comes from the `AIRTABLE_API_TOKEN` secret on the `staging` GitHub Actions environment

The base, table and view IDs and the **Published on Website** field ID are constants at the top of `scripts/import-airtable.ts`; the **Publication Status** field ID is in `airtableReports.ts`. The columns each part reads live in `GRANTEE_FIELDS` (`src/utils/main/airtableRecords.ts`), `REPORT_FIELDS` (`airtableReports.ts`) and `PROFILE_FIELDS` (`airtableProfiles.ts`), each mapped from its Airtable field ID. The sync logs a renamed directory column so the name in code can be updated. To render a new directory column, add it to `GRANTEE_FIELDS` and read it in `src/utils/main/grantee.ts`. The JSON is committed, so never add the internal **Project** column.

### Automated Sync

`.github/workflows/sync-airtable.yml` runs the same script on a schedule and, when the data has changed, **opens a pull request against `staging`** rather than committing to it. This is public-facing data, so a person sees every change before it ships.

- **Schedule**: 09:00 SAST daily (`07:00 UTC`), one hour after the Strapi content sync so it branches from a settled `staging`. `workflow_dispatch` runs it on demand.
- **When nothing changed**: the run is a true no-op — no branch, no empty commit, no PR. It reports the decision in the run summary and exits green.
- **When something changed**: the workflow commits the four JSON files and the synced images as `chore(data): sync Airtable data`, force-pushes the branch `chore/airtable-grantee-sync`, and opens a PR — or refreshes the existing one, so there is never more than one open.
- **When the sync fails**: no PR is opened, and Slack (`#frontend-team`) is told, with a link to the run whose log lists the problems.
- **The PR body** reports the before and after counts of directory records, grant reports and grantee profiles (e.g. `267 → 269`), so the change can be sanity-checked without reading thousands of lines of JSON.
- **Merging it** triggers a Netlify build of staging, same as any other merge.
- **Secrets**: the job runs in the `staging` GitHub Actions environment, which holds both the Airtable token and the GitHub App credential used to open the PR.

The branch is recreated from `staging` on every run, which keeps the PR at exactly one commit and means it can never develop a merge conflict. The flip side: anything committed to that branch by hand is discarded on the next run.

## Developers Roadmap (Linear Integration)

The `/developers/roadmap` page shows a public timeline of tech projects sourced from a Linear custom view. It is server-side rendered (`export const prerender = false`): the page reads a pre-built snapshot from Netlify Blobs at request time and never calls the Linear API itself.

```text
Linear API ──(sync function)──▶ Netlify Blob ──(SSR read at request time)──▶ /developers/roadmap ──▶ Netlify CDN cache
```

Two Netlify Functions build the snapshot from Linear and write it to the blob (store `roadmap`, key `roadmap-snapshot`):

- `netlify/functions/roadmap-sync.mts` runs on a 12-hour cron (`0 */12 * * *`, UTC) on Netlify's scheduled-functions infrastructure.
- `netlify/functions/roadmap-sync-now.mts` is a manual trigger at `POST /api/roadmap-sync`, protected by a bearer `API_SECRET` and rate-limited to once per 5 minutes.

Both fetch Linear, overwrite the blob, and purge the CDN cache. The page renders whatever is in the blob.

### When does the roadmap refresh?

- **Automatically every 12 hours**, via the scheduled function. This runs on Netlify's cron independently of site builds and traffic.
- **On demand**, when someone calls the manual endpoint.
- **Not on build.** Builds do not re-fetch Linear or seed the blob; the blob persists across deploys. (A deploy _does_ purge the CDN cache via the `purge-roadmap` plugin so code changes render, but it re-renders from the existing blob, not fresh Linear data.)
- **Not instantly on a Linear edit.** There is no Linear webhook, so a change in Linear appears at the next scheduled sync (within 12h) or whenever the manual endpoint is called. A Linear webhook pointed at the manual endpoint would make this near-instant and is a possible future addition.

### Triggering a manual sync

There is no UI button. Anyone with the `API_SECRET` can force an immediate refresh:

```sh
curl -X POST https://<site>/api/roadmap-sync \
  -H "Authorization: Bearer $API_SECRET"
```

### CDN caching (important)

The page sets `Netlify-CDN-Cache-Control: public, max-age=43200, stale-while-revalidate=86400`, so Netlify's CDN caches the rendered HTML for 12 hours. This keeps the page fast, but it means a freshly-synced blob is not visible until that cached HTML is invalidated.

The page also tags its response with `Netlify-Cache-ID: roadmap`. After each write, the sync functions call `purgeCache({ tags: ['roadmap'] })` (from `@netlify/functions`) to invalidate that tag, so the next request re-renders with the new data. A manual sync therefore shows fresh data on the next request.

This is Netlify _Durable Cache_ (confirmed by the `cache-status: "Netlify Durable"` response header), which persists across deploys by design. The data sync above purges on **data** changes, but a pure **code** change — e.g. editing the inline styles in `RoadmapBoard.astro` — would otherwise deploy successfully and keep serving the old cached HTML for up to 12h, because nothing tied to the deploy calls `purgeCache`. (Symptom: the fix works in `pnpm start` but the deploy preview looks stale.)

The `netlify/plugins/purge-roadmap` build plugin closes that gap. Its `onSuccess` hook calls `purgeCache({ tags: ['roadmap'], token })` on every successful deploy, so code/CSS changes show up immediately, and is scoped to the deploy (preview purges preview, prod purges prod). It is registered as a second `[[plugins]]` entry in `netlify.toml`, separate from `cache-images` (which is a build-time _image_ cache, unrelated to this CDN cache).

Unlike the sync functions' token-free `purgeCache()` call, the build plugin runs in the build context, which does not always have a purge-capable token auto-injected. It reads `NETLIFY_API_TOKEN` from the environment and passes it explicitly; if the variable isn't set, the plugin logs a warning and skips the purge rather than failing the build. In practice this means:

- **Production**: set `NETLIFY_API_TOKEN` (a personal access token, see "Environment variables" below) so post-deploy purges actually run.
- **Deploy previews**: if the token isn't scoped/available for preview contexts, the plugin no-ops — code changes on a preview may keep serving stale cached HTML until the 12h cache expires. Check the deploy log for `[purge-roadmap]` to confirm whether the purge ran or was skipped.

### Environment variables

| Variable                | Required   | Notes                                                                                                                                                                                                                                       |
| ----------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `LINEAR_API_KEY`        | Production | Read-only Linear API key used by the sync functions.                                                                                                                                                                                        |
| `API_SECRET`            | Production | Bearer token gating `POST /api/roadmap-sync`.                                                                                                                                                                                               |
| `LINEAR_CUSTOM_VIEW_ID` | No         | Defaults to the public roadmap view, baked into `src/linear/env.ts`. Set to override.                                                                                                                                                       |
| `NETLIFY_API_TOKEN`     | No         | Personal access token used by the `purge-roadmap` build plugin to purge the CDN cache post-deploy. Missing it just skips the post-deploy purge (see "CDN caching" above) — it does not affect the sync functions' own `purgeCache()` calls. |

Only the sync functions read `LINEAR_API_KEY` / `API_SECRET` / `LINEAR_CUSTOM_VIEW_ID`; the page does not. A missing `LINEAR_API_KEY` fails the sync (logged in Netlify's function logs) without breaking the page.

### Local development

The roadmap page works locally with no secrets:

`astro dev` has no Blobs runtime, so the blob read always fails locally and the page falls back to `loadDevSnapshot()` (`src/utils/main/roadmap/devSnapshot.ts`):

- **No `LINEAR_API_KEY`** → renders the bundled fixture (`src/data/roadmap/fixture.ts`), so the page works with zero setup.
- **`LINEAR_API_KEY` set** → fetches live Linear data directly, under either `pnpm start` or `netlify dev`. (`netlify dev` injects `.env` into `process.env`; `pnpm start` exposes it via `import.meta.env` — the helper reads both.) No manual `/api/roadmap-sync` POST is needed locally.

To avoid re-hitting Linear on every reload or code change, the live snapshot is cached two ways: an in-memory memo for repeat requests, plus a 10-minute on-disk cache in the OS temp dir that survives HMR / dev-server restarts. So Linear is fetched at most once per 10 minutes during local dev. The blob/sync/function path itself still requires `netlify dev`.

In production, an empty or unreadable blob renders a graceful empty state rather than placeholder data.

## Image Optimization

Raster images (`.jpg`, `.jpeg`, `.png`, `.webp`, `.gif`) are automatically optimized at build time via `scripts/optimize-images.ts`. The script uses [`sharp`](https://sharp.pixelplumbing.com/) to produce WebP variants at three responsive widths (640px, 1280px, 1920px) plus a full-size WebP, writing outputs to `public/img/optimized/`.

The script runs automatically as part of `pnpm run build` (via the `prebuild` hook). You can also run it manually:

```sh
pnpm run optimize:images
```

**How it works:**

- Images are sourced from three locations:
  - `public/img/` — static assets committed to the repo
  - `public/uploads/img/original/` — images uploaded via Strapi
  - `public/sessionize-speakers/img/` — summit speaker photos downloaded by `pnpm run sync:sessionize`. Variants go to `public/img/optimized/sessionize-speakers/`
- The 2 MB size limit fails the build for the first two locations. For Sessionize photos it only prints a warning, because speakers upload those photos to a third party and we cannot resize the originals
- Each image produces variants at widths ≤ its original width, avoiding upscaling
- Outputs are cached: a variant is skipped if it already exists and is newer than the source
- The `public/img/optimized/` directory is gitignored — variants are generated at build time

**Component usage:**

The `OptimizedImage` Astro component (`src/components/shared/OptimizedImage.astro`) wraps the optimized variants in a `<picture>` element with a WebP `<source srcset="...">` and a responsive `sizes` attribute, falling back to the original `<img>` if no variants exist. It is wired into all MDX contexts as the default `img` renderer, so inline images in content get responsive output automatically.

To use it directly in Astro templates:

```astro
import OptimizedImage from '@/components/shared/OptimizedImage.astro'

<OptimizedImage
  src="/img/hero.png"
  alt="Hero image"
  sizes="(max-width: 640px) 100vw, 50vw"
/>
```

SVGs are passed through unchanged.

## More Info

Details on **Strapi lifecycles**, **MDX syncing**, and **preview functionality**, and how to **set up a local Strapi instance** are documented in [/cms/README.md](https://github.com/interledger/interledger.org-v5/blob/main/cms/README.md).
