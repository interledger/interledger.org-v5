import { z } from 'zod'
import { relatedArticlePathSlug } from './relatedArticlePathSlug'

const heroCtaSchema = z.object({
  text: z.string(),
  link: z.string(),
  style: z.enum(['primary', 'secondary']).optional(),
  external: z.boolean().optional(),
  document: z.boolean().optional()
})

// Normalizes a slug by stripping any leading or trailing slashes so that
// "grants/web-grant", "/grants/web-grant", "grants/web-grant/", and
// "/grants/web-grant/" all resolve to the same route.
// Same as `trimSlashes` in src/utils/shared/url.ts, kept local on purpose:
// CMS vitest transforms this file with only cms/ installed (see tsconfig.json
// here), and an import from outside src/schemas pulls in the Astro tsconfig.
const bareSlugSchema = z.string().transform((s) => s.replace(/^\/+|\/+$/g, ''))

// One pathSlug segment: lowercase letters and digits, with single hyphens
// between words (INTORG-574). Mirrors `PATH_SLUG_SEGMENT` in
// cms/src/utils/relativeLinks.ts, which applies the same rule on save. Change
// both together. Kept local for the same reason as bareSlugSchema.
const PATH_SLUG_SEGMENT = '[a-z0-9]+(?:-[a-z0-9]+)*'
const BARE_PATH_SLUG = new RegExp(
  `^${PATH_SLUG_SEGMENT}(?:/${PATH_SLUG_SEGMENT})*$`
)

// A file edited in the repo never passes the CMS save hook, so a bad slug
// would otherwise ship as a URL.
const isPathSlugOrEmpty = (s: string) => s === '' || BARE_PATH_SLUG.test(s)
const PATH_SLUG_FORMAT_MESSAGE =
  'pathSlug can only use lowercase letters, numbers and hyphens between slashes, like /about-us/'

// Every locale shares the English pathSlug and the route adds /es/ itself
// (ADR-004), so a slug starting with it serves the page at /es/es/…. The CMS
// strips it on save (toCanonicalPathSlug); a file edited in the repo is
// caught here. Kept local for the same reason as bareSlugSchema.
const LOCALE_PREFIX = /^es(?:\/|$)/
const hasNoLocalePrefix = (s: string) => !LOCALE_PREFIX.test(s)
const LOCALE_PREFIX_MESSAGE =
  "pathSlug can't start with /es/: every language uses the English pathSlug, and the Spanish page gets /es/ in front of it automatically"

const pathSlugSchema = (required = true) =>
  required
    ? bareSlugSchema
        .refine((s) => s.length > 0, 'pathSlug is required')
        .refine(isPathSlugOrEmpty, PATH_SLUG_FORMAT_MESSAGE)
        .refine(hasNoLocalePrefix, LOCALE_PREFIX_MESSAGE)
    : bareSlugSchema
        .refine(isPathSlugOrEmpty, PATH_SLUG_FORMAT_MESSAGE)
        .refine(hasNoLocalePrefix, LOCALE_PREFIX_MESSAGE)

// The blog route is /blog/[id], one param, so a nested slug has no page and
// Astro fails with "Missing parameter: id". The CMS rejects it on save too.
const blogPathSlugSchema = pathSlugSchema().refine(
  (s) => !s.includes('/'),
  "a blog post's pathSlug can't have a slash inside it, like /my-post/"
)

// `localizes` names the English pathSlug, so it is compared bare like one.
const localizesSchema = bareSlugSchema.optional()

// Work-in-progress flag. Production builds drop drafts from every collection
// read (see src/utils/main/gatedCollection.ts); other builds show them. The
// CMS writes `draft: true` only when set, so a missing key means published.
const draftSchema = z.boolean().optional().default(false)

// Allowed blog categories. Keep in sync with the `shared.category` Strapi component
// (cms/src/components/shared/category.json) and the `blog.categories.*` keys in
// src/data/ui.ts. Comms will provide an updated list later (INTORG-765); when it
// lands, add the new values here and retire the legacy ones.
const blogCategories = [
  'Community',
  'Engineering',
  'Grantmaking',
  'Interledger Technology',
  'News',
  'Policy and Advocacy',
  'Thought Leadership'
] as const

export type BlogCategory = (typeof blogCategories)[number]

const AuthorBioSchema = z.object({
  author: z.string(),
  link: z.string().optional(),
  text: z.string().optional(),
  image: z.string().optional(),
  imageAlt: z.string().nullable().optional()
})

export type AuthorBioType = z.infer<typeof AuthorBioSchema>

export const foundationBlogFrontmatterSchema = z.object({
  title: z.string().min(1, 'title is required'),
  description: z.string().min(1, 'description is required'),
  date: z.coerce.date(),
  // Optional manual entry — only set when a post has a meaningful editorial update.
  lastUpdated: z.coerce.date().optional(),
  pathSlug: blogPathSlugSchema,
  // Pins the post into the featured section at the top of the blog listing.
  featured: z.boolean().default(false),
  // Desktop feature image. Optional here so a file without one does not stop
  // the Astro build; Strapi and the MDX sync (`buildBlogPayload`) reject a
  // non-legacy post without one.
  featureImage: z.string().optional(),
  featureImageAlt: z.string().nullable().optional(),
  // Base64 LQIP blur placeholder, generated at CMS sync time. Optional: absent
  // for content synced before this field existed, or when generation failed.
  featureImageBlur: z.string().optional(),
  // Optional mobile feature image; falls back to the desktop image when absent.
  // Own alt lives on the media file (and in featureImageMobileAlt frontmatter);
  // when omitted at render time, UI falls back to featureImageAlt.
  featureImageMobile: z.string().optional(),
  featureImageMobileAlt: z.string().nullable().optional(),
  featureImageMobileBlur: z.string().optional(),
  thumbnailImage: z.string().optional(),
  thumbnailImageAlt: z.string().nullable().optional(),
  articleBios: z.array(AuthorBioSchema).optional().default([]),
  categories: z.array(z.enum(blogCategories)).default([]),
  // Exactly 3 related posts. The CMS requires `/blog/{slug}/` and rejects a
  // bare slug, a URL, or another section (INTORG-1346). This reduces a
  // `/blog/{slug}/` path, and a legacy bare slug still in a file, to the
  // pathSlug the page matches. A bad file still parses.
  relatedArticles: z
    .array(z.string().transform(relatedArticlePathSlug))
    .length(3),
  // Reserved for migrated v4 developer blog posts; lets them render without
  // a feature image or thumbnail. Hidden from Strapi editors.
  legacy: z.boolean().optional().default(false),
  draft: draftSchema,
  localizes: localizesSchema,
  locale: z.string().optional()
})

export type FoundationBlogFrontmatterType = z.infer<
  typeof foundationBlogFrontmatterSchema
>

export const foundationPageFrontmatterSchema = z.object({
  title: z.string().min(1, 'title is required'),
  pathSlug: pathSlugSchema(),
  description: z.string().min(1, 'description is required'),
  heroTitle: z.string().optional(),
  heroDescription: z.string().optional(),
  heroImage: z.string().optional(),
  heroImageAlt: z.string().nullable().optional(),
  // Base64 LQIP blur placeholder, generated at CMS sync time. Optional: absent
  // for content synced before this field existed, or when generation failed.
  heroImageBlur: z.string().optional(),
  heroImageMobile: z.string().optional(),
  heroImageMobileAlt: z.string().nullable().optional(),
  heroImageMobileBlur: z.string().optional(),
  heroCtas: z.array(heroCtaSchema).max(1).optional(),
  draft: draftSchema,
  localizes: localizesSchema,
  locale: z.string().optional()
})

export const summitPageFrontmatterSchema = z.object({
  title: z.string().min(1, 'title is required'),
  pathSlug: pathSlugSchema(),
  description: z.string().min(1, 'description is required'),
  heroTitle: z.string().optional(),
  heroDescription: z.string().optional(),
  heroImage: z.string().optional(),
  heroImageBlur: z.string().optional(),
  heroCtas: z.array(heroCtaSchema).optional(),
  draft: draftSchema,
  localizes: localizesSchema,
  locale: z.string().optional()
})

// Hackathon custom pages. Fixed-section collection (see ADR-003): unlike the
// cross-section faqs/reports/profiles collections, there is no `section`
// field — every entry belongs to the hackathon microsite by virtue of living
// in this collection. Body content is a Strapi dynamic zone rendered as MDX.
export const hackathonPageFrontmatterSchema = z.object({
  title: z.string().min(1, 'title is required'),
  pathSlug: pathSlugSchema(),
  description: z.string().min(1, 'description is required'),
  heroTitle: z.string().trim().min(1, 'heroTitle cannot be blank').optional(),
  heroDescription: z.string().optional(),
  heroImage: z.string().optional(),
  heroImageAlt: z.string().nullable().optional(),
  // Base64 LQIP blur placeholder, generated at CMS sync time. Optional: absent
  // for content synced before this field existed, or when generation failed.
  heroImageBlur: z.string().optional(),
  heroImageMobile: z.string().optional(),
  heroImageMobileAlt: z.string().nullable().optional(),
  heroImageMobileBlur: z.string().optional(),
  heroCtas: z.array(heroCtaSchema).max(1).optional(),
  draft: draftSchema,
  localizes: localizesSchema,
  locale: z.string().optional()
})
export type HackathonPageFrontmatterType = z.infer<
  typeof hackathonPageFrontmatterSchema
>

// Keep in sync with cms/src/utils/ctaStrip.ts (CTA_STRIP_COLORS).
const ctaStripColorSchema = z.enum(['purple', 'green']).optional()

const grantCtaStripSchema = z
  .object({
    heading: z.string().optional(),
    description: z.string().optional(),
    buttonText: z.string(),
    buttonLink: z.string(),
    buttonExternal: z.boolean().optional(),
    buttonDocument: z.boolean().optional(),
    secondaryButtonText: z.string().optional(),
    secondaryButtonLink: z.string().optional(),
    secondaryButtonExternal: z.boolean().optional(),
    secondaryButtonDocument: z.boolean().optional(),
    color: ctaStripColorSchema
  })
  // The secondary CTA is an all-or-nothing pair everywhere else: the MDX
  // handler, the serializer, the renderer and the Strapi validator all need
  // both halves. Without this rule, frontmatter with only one half validates
  // here and is then dropped without a word at render time (Jonathan and
  // Copilot, #484). Whitespace counts as empty, matching those four.
  .superRefine((strip, ctx) => {
    const hasText = Boolean(strip.secondaryButtonText?.trim())
    const hasLink = Boolean(strip.secondaryButtonLink?.trim())

    if (hasText === hasLink) return

    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: [hasText ? 'secondaryButtonLink' : 'secondaryButtonText'],
      message: hasText
        ? 'secondaryButtonLink is required when secondaryButtonText is set'
        : 'secondaryButtonText is required when secondaryButtonLink is set'
    })
  })

const grantInfoCardSchema = z.object({
  heading: z.string().min(1, 'card heading is required'),
  body: z.string().min(1, 'card body is required')
})

const grantInfoCardsSchema = z.object({
  heading: z.string().optional(),
  cards: z.tuple([
    grantInfoCardSchema,
    grantInfoCardSchema,
    grantInfoCardSchema
  ])
})

const grantFaqItemSchema = z.object({
  question: z.string().min(1, 'question is required'),
  answer: z.string().min(1, 'answer is required')
})

const grantFaqSectionSchema = z
  .object({
    title: z.string().trim().min(1, 'title is required'),
    subtitle: z.string().optional(),
    description: z.string().trim().min(1, 'description is required'),
    ctaText: z.string().optional(),
    ctaLink: z.string().optional(),
    ctaExternal: z.boolean().optional(),
    ctaDocument: z.boolean().optional(),
    items: z.array(grantFaqItemSchema).min(2)
  })
  // Same all-or-nothing rule as grantCtaStripSchema's secondary CTA (#484):
  // the renderer only shows the button when both halves are present, so one
  // half alone would validate here and then vanish silently at render time.
  .superRefine((section, ctx) => {
    const hasText = Boolean(section.ctaText?.trim())
    const hasLink = Boolean(section.ctaLink?.trim())

    if (hasText === hasLink) return

    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: [hasText ? 'ctaLink' : 'ctaText'],
      message: hasText
        ? 'ctaLink is required when ctaText is set'
        : 'ctaText is required when ctaLink is set'
    })
  })

export const grantPageFrontmatterSchema = z.object({
  title: z.string().min(1, 'title is required'),
  pathSlug: pathSlugSchema(),
  description: z.string().min(1, 'description is required'),
  heroTitle: z.string().trim().min(1, 'heroTitle cannot be blank').optional(),
  heroDescription: z.string().optional(),
  heroImage: z.string().optional(),
  heroImageAlt: z.string().nullable().optional(),
  // Base64 LQIP blur placeholder, generated at CMS sync time. Optional: absent
  // for content synced before this field existed, or when generation failed.
  heroImageBlur: z.string().optional(),
  heroImageMobile: z.string().optional(),
  heroImageMobileAlt: z.string().nullable().optional(),
  heroImageMobileBlur: z.string().optional(),
  heroCtas: z.array(heroCtaSchema).max(1).optional(),
  programOverview: z.string().optional(),
  primaryCta: z
    .object({
      text: z.string(),
      link: z.string(),
      external: z.boolean().optional(),
      document: z.boolean().optional()
    })
    .optional(),
  infoCards: grantInfoCardsSchema.optional(),
  faqSection: grantFaqSectionSchema.optional(),
  ctaStrip: grantCtaStripSchema,
  metaImage: z.string().optional(),
  canonicalUrl: z.string().optional(),
  draft: draftSchema,
  localizes: localizesSchema,
  locale: z.string().optional()
})

export type GrantPageFrontmatterType = z.infer<
  typeof grantPageFrontmatterSchema
>

export const grantOverviewPageFrontmatterSchema = z.object({
  title: z.string().min(1, 'title is required'),
  pathSlug: pathSlugSchema(),
  description: z.string().min(1, 'description is required'),
  heroTitle: z.string().optional(),
  heroDescription: z.string().optional(),
  heroImage: z.string().optional(),
  heroImageAlt: z.string().nullable().optional(),
  // Base64 LQIP blur placeholder, generated at CMS sync time. Optional: absent
  // for content synced before this field existed, or when generation failed.
  heroImageBlur: z.string().optional(),
  heroImageMobile: z.string().optional(),
  heroImageMobileAlt: z.string().nullable().optional(),
  heroImageMobileBlur: z.string().optional(),
  heroCtas: z.array(heroCtaSchema).max(1).optional(),
  followUpContent: z.string().optional(),
  ctaStrip: grantCtaStripSchema,
  metaImage: z.string().optional(),
  canonicalUrl: z.string().optional(),
  draft: draftSchema,
  localizes: localizesSchema,
  locale: z.string().optional()
})

export type GrantOverviewPageFrontmatterType = z.infer<
  typeof grantOverviewPageFrontmatterSchema
>

// Site section for cross-section templates (profiles, reports, etc.). Controls
// routing and breadcrumbs only — never where the MDX file is stored on disk.
const sectionSchema = z.enum(['summit', 'hackathon', 'foundation'])

// Profile pages (ambassadors, judges, leadership, etc., grouped by the free-text
// `category` field). For `section: foundation`, pathSlug is the full site path
// (e.g. grant/fellowship/jane-doe, team/jane-doe). For summit or hackathon,
// pathSlug is relative to that section prefix (e.g. 2025/judges/jane-doe).
export const profileFrontmatterSchema = z.object({
  pathSlug: pathSlugSchema(),
  name: z.string().min(1, 'name is required'),
  section: sectionSchema,
  /** URL path to the Strapi upload; nullable because the lifecycle writes null when no photo. */
  photo: z.string().nullable(),
  photoAlt: z.string().nullable().optional(),
  category: z.string().nullable().optional(),
  tagline: z.string().nullable().optional(),
  description: z.string().nullable().optional(),
  role: z.string().nullable().optional(),
  cta: heroCtaSchema.optional(),
  locale: z.string(),
  draft: draftSchema,
  localizes: localizesSchema
})
export type ProfileFrontmatterType = z.infer<typeof profileFrontmatterSchema>

const faqItemSchema = z.object({
  question: z.string().min(1, 'question is required'),
  answer: z.string().min(1, 'answer is required')
})

const faqSectionSchema = z.object({
  heading: z.string().min(1, 'heading is required'),
  items: z.array(faqItemSchema).min(1)
})

// FAQ pages. Cross-section template (see ADR-003): pathSlug is relative to
// whichever `section` the editor picks, e.g. for `foundation`, faq or
// grant/education/on-campus/faq.
export const faqFrontmatterSchema = z.object({
  title: z.string().min(1, 'title is required'),
  pathSlug: pathSlugSchema(),
  section: sectionSchema,
  heading: z.string().min(1, 'heading is required'),
  description: z.string().min(1, 'description is required'),
  introParagraph: z.string().nullable().optional(),
  faqSections: z.array(faqSectionSchema).min(1),
  locale: z.string(),
  draft: draftSchema,
  localizes: localizesSchema
})
export type FaqFrontmatterType = z.infer<typeof faqFrontmatterSchema>
export type FaqSectionType = z.infer<typeof faqSectionSchema>
export type FaqItemType = z.infer<typeof faqItemSchema>

// Optional publish/last-updated dates for a report. When present, publishDate
// is required; lastUpdated is only ever meaningful alongside a publishDate.
const reportDateSchema = z.object({
  publishDate: z.coerce.date(),
  lastUpdated: z.coerce.date().optional()
})

// Report/research pages. Cross-section template (see ADR-003): pathSlug is
// relative to whichever `section` the editor picks, e.g. for `foundation`,
// policy-and-advocacy/role-stablecoins-...
export const reportFrontmatterSchema = z.object({
  title: z.string().min(1, 'title is required'),
  pathSlug: pathSlugSchema(),
  section: sectionSchema,
  heading: z.string().min(1, 'heading is required'),
  description: z.string().min(1, 'description is required'),
  date: reportDateSchema.optional(),
  authorBios: z.array(AuthorBioSchema).optional().default([]),
  locale: z.string(),
  draft: draftSchema,
  localizes: localizesSchema
})
export type ReportFrontmatterType = z.infer<typeof reportFrontmatterSchema>

const podcastCtaStripSchema = z.object({
  heading: z.string(),
  description: z.string(),
  buttonText: z.string(),
  buttonLink: z.string(),
  buttonExternal: z.boolean().optional(),
  buttonDocument: z.boolean().optional(),
  // #481 removed these along with `color`, correctly at the time: the
  // component had no secondary CTA then. INTORG-908 puts one back, and the
  // podcast page uses `blocks.cta-strip`, so it can carry one again.
  secondaryButtonText: z.string().optional(),
  secondaryButtonLink: z.string().optional(),
  secondaryButtonExternal: z.boolean().optional(),
  secondaryButtonDocument: z.boolean().optional(),
  color: ctaStripColorSchema
})

const podcastTitleCardSchema = z.object({
  heading: z.string().min(1, 'heading is required'),
  subHeading: z.string().optional(),
  description: z.string().min(1, 'description is required'),
  secondaryCta: z.object({
    text: z.string(),
    link: z.string(),
    external: z.boolean().optional()
  })
})

// A block intro in frontmatter (ADR-009): the keys the CMS writes, each
// optional; the CMS leaves the whole object out when it is empty.
const blockIntroSchema = z
  .object({
    heading: z.string().optional(),
    subheading: z.string().optional(),
    description: z.string().optional()
  })
  .strict()

const podcastTitleCardsSchema = z.object({
  intro: blockIntroSchema.optional(),
  columns: z.enum(['Three', 'Two']),
  ariaLabel: z.string().min(1, 'ariaLabel is required'),
  cards: z.array(podcastTitleCardSchema).min(1)
})

// Each podcast episode embeds via a Castopod or YouTube URL — see
// detectVideoProvider (src/utils/main/video.ts) for how the player branches.
const podcastItemSchema = z.object({
  title: z.string().min(1, 'title is required'),
  description: z.string().min(1, 'description is required'),
  url: z.string().min(1, 'url is required'),
  series: z.enum(['Interledger Salon', 'Future Money', 'Off the Ledger'])
})

// Podcast landing page. No dynamic zone — hero, title cards, episodes, and CTA
// strip are page-owned fields. Only the entry with pathSlug === 'podcast'
// (PODCAST_PAGE_SLUG) is ever rendered, across the dedicated, paginated
// podcast routes (see src/utils/main/podcastPagination.ts).
export const podcastPageFrontmatterSchema = z.object({
  title: z.string().min(1, 'title is required'),
  pathSlug: pathSlugSchema(),
  description: z.string().min(1, 'description is required'),
  heroTitle: z.string().optional(),
  heroDescription: z.string().optional(),
  heroImage: z.string().optional(),
  heroImageAlt: z.string().nullable().optional(),
  // Base64 LQIP blur placeholder, generated at CMS sync time. Optional: absent
  // for content synced before this field existed, or when generation failed.
  heroImageBlur: z.string().optional(),
  heroImageMobile: z.string().optional(),
  heroImageMobileAlt: z.string().nullable().optional(),
  heroImageMobileBlur: z.string().optional(),
  heroCtas: z.array(heroCtaSchema).max(1).optional(),
  textSection: z.string().optional(),
  titleCards: podcastTitleCardsSchema,
  podcasts: z.array(podcastItemSchema).min(1),
  ctaStrip: podcastCtaStripSchema,
  locale: z.string().optional(),
  localizes: localizesSchema
})
export type PodcastPageFrontmatterType = z.infer<
  typeof podcastPageFrontmatterSchema
>
export type PodcastItemType = z.infer<typeof podcastItemSchema>
export type PodcastTitleCardType = z.infer<typeof podcastTitleCardSchema>

// Legacy export for backward compatibility
export const pageFrontmatterSchema = foundationPageFrontmatterSchema
