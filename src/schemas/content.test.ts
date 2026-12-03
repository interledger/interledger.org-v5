import { readFileSync } from 'node:fs'
import { describe, it, expect } from 'vitest'
import {
  faqFrontmatterSchema,
  foundationBlogFrontmatterSchema,
  foundationPageFrontmatterSchema,
  grantOverviewPageFrontmatterSchema,
  grantPageFrontmatterSchema,
  hackathonPageFrontmatterSchema,
  podcastPageFrontmatterSchema,
  profileFrontmatterSchema,
  reportFrontmatterSchema,
  summitPageFrontmatterSchema
} from './content'

const base = {
  title: 'A post',
  description: 'A short description',
  date: '2025-01-01',
  pathSlug: 'a-post',
  categories: ['News'],
  relatedArticles: ['one', 'two', 'three']
}

describe('foundationBlogFrontmatterSchema', () => {
  it('accepts a minimal valid post and applies defaults', () => {
    const parsed = foundationBlogFrontmatterSchema.parse(base)

    expect(parsed.featured).toBe(false)
    expect(parsed.legacy).toBe(false)
    expect(parsed.relatedArticles).toEqual(['one', 'two', 'three'])
    expect(parsed.lastUpdated).toBeUndefined()
    expect(parsed.date).toBeInstanceOf(Date)
  })

  // Content stores slugs as `/slug/` (INTORG-1254); routing compares them bare.
  it('strips slashes from pathSlug, localizes and relatedArticles', () => {
    const parsed = foundationBlogFrontmatterSchema.parse({
      ...base,
      pathSlug: '/a-post/',
      localizes: '/the-original/',
      relatedArticles: ['/blog/one/', '/two/', 'three']
    })

    expect(parsed.pathSlug).toBe('a-post')
    expect(parsed.localizes).toBe('the-original')
    expect(parsed.relatedArticles).toEqual(['one', 'two', 'three'])
  })

  it('coerces date and lastUpdated to Date', () => {
    const parsed = foundationBlogFrontmatterSchema.parse({
      ...base,
      lastUpdated: '2025-02-01'
    })

    expect(parsed.lastUpdated).toBeInstanceOf(Date)
  })

  // /blog/[id] takes one param: a nested slug failed the build with
  // "Missing parameter: id".
  it('rejects a pathSlug with a slash inside it', () => {
    const result = foundationBlogFrontmatterSchema.safeParse({
      ...base,
      pathSlug: '/foundation-blog-post/carlos-madrigal/'
    })

    expect(result.success).toBe(false)
    expect(result.error?.issues[0]?.message).toMatch(/slash inside it/)
  })

  it('rejects an unknown category', () => {
    const result = foundationBlogFrontmatterSchema.safeParse({
      ...base,
      categories: ['Not A Real Category']
    })

    expect(result.success).toBe(false)
  })

  it('rejects more than three related articles', () => {
    const result = foundationBlogFrontmatterSchema.safeParse({
      ...base,
      relatedArticles: ['one', 'two', 'three', 'four']
    })

    expect(result.success).toBe(false)
  })

  it('rejects fewer than three related articles', () => {
    const result = foundationBlogFrontmatterSchema.safeParse({
      ...base,
      relatedArticles: ['one', 'two']
    })

    expect(result.success).toBe(false)
  })

  it('requires relatedArticles', () => {
    const withoutRelatedArticles: Record<string, unknown> = { ...base }
    delete withoutRelatedArticles.relatedArticles

    const result = foundationBlogFrontmatterSchema.safeParse(
      withoutRelatedArticles
    )

    expect(result.success).toBe(false)
  })

  it('accepts an author with an optional link', () => {
    const parsed = foundationBlogFrontmatterSchema.parse({
      ...base,
      articleBios: [{ author: 'Jane', link: 'https://example.com' }]
    })

    expect(parsed.articleBios[0].link).toBe('https://example.com')
  })

  it('accepts a mobile feature image alongside the desktop one', () => {
    const parsed = foundationBlogFrontmatterSchema.parse({
      ...base,
      featureImage: '/desktop.jpg',
      featureImageMobile: '/mobile.jpg',
      featureImageMobileAlt: 'Mobile crop of the feature image'
    })

    expect(parsed.featureImageMobile).toBe('/mobile.jpg')
    expect(parsed.featureImageMobileAlt).toBe(
      'Mobile crop of the feature image'
    )
  })

  it('no longer accepts a pillar field as meaningful (ignored, not required)', () => {
    // pillar was removed; supplying it must not be required and must not break.
    const parsed = foundationBlogFrontmatterSchema.parse(base)
    expect('pillar' in parsed).toBe(false)
  })

  it('requires a title', () => {
    const result = foundationBlogFrontmatterSchema.safeParse({
      ...base,
      title: ''
    })

    expect(result.success).toBe(false)
  })
})

const podcastPageBase = {
  title: 'Podcasts',
  pathSlug: 'podcast',
  description: 'A short description of the podcast landing page.',
  titleCards: {
    columns: 'Three' as const,
    ariaLabel: 'Featured podcast series',
    cards: [
      {
        heading: 'Future Money',
        description: 'A podcast about the future of money.',
        secondaryCta: { text: 'Listen now', link: '/podcast' }
      }
    ]
  },
  podcasts: [
    {
      title: 'Episode one',
      description: 'The first episode.',
      url: 'https://podcast.interledger.org/@futuremoneypodcast/episodes/one/embed/light',
      series: 'Future Money' as const
    }
  ],
  ctaStrip: {
    heading: 'Listen now',
    description: 'Catch every episode.',
    buttonText: 'Listen',
    buttonLink: '/podcast'
  }
}

describe('podcastPageFrontmatterSchema', () => {
  it('accepts a minimal valid page', () => {
    const result = podcastPageFrontmatterSchema.safeParse(podcastPageBase)
    expect(result.success).toBe(true)
  })

  it('accepts a title cards intro and rejects an unknown intro key', () => {
    const withIntro = (intro: Record<string, string>) =>
      podcastPageFrontmatterSchema.safeParse({
        ...podcastPageBase,
        titleCards: { ...podcastPageBase.titleCards, intro }
      })

    expect(withIntro({ heading: 'Explore our Featured Series' }).success).toBe(
      true
    )
    expect(withIntro({ title: 'Explore our Featured Series' }).success).toBe(
      false
    )
  })

  it('rejects a page with no title cards', () => {
    const result = podcastPageFrontmatterSchema.safeParse({
      ...podcastPageBase,
      titleCards: { ...podcastPageBase.titleCards, cards: [] }
    })
    expect(result.success).toBe(false)
  })

  it('rejects a page with no podcasts', () => {
    const result = podcastPageFrontmatterSchema.safeParse({
      ...podcastPageBase,
      podcasts: []
    })
    expect(result.success).toBe(false)
  })

  it('rejects an unknown series value', () => {
    const result = podcastPageFrontmatterSchema.safeParse({
      ...podcastPageBase,
      podcasts: [{ ...podcastPageBase.podcasts[0], series: 'Not A Series' }]
    })
    expect(result.success).toBe(false)
  })
})

describe('grantPageFrontmatterSchema, the ctaStrip secondary pair', () => {
  const grantPageBase = {
    title: 'A grant',
    pathSlug: 'a-grant',
    description: 'A short description',
    ctaStrip: {
      buttonText: 'Apply now',
      buttonLink: '/apply'
    }
  }

  // The secondary CTA is all or nothing everywhere else: the MDX handler, the
  // serializer, the renderer and the Strapi validator all need both halves.
  // Without this rule, half a pair validated here and was then dropped without
  // a word at render time.
  const withStrip = (strip: Record<string, unknown>) => ({
    ...grantPageBase,
    ctaStrip: { ...grantPageBase.ctaStrip, ...strip }
  })

  it('accepts green and rejects an unknown colour', () => {
    expect(
      grantPageFrontmatterSchema.safeParse(withStrip({ color: 'green' }))
        .success
    ).toBe(true)
    expect(
      grantPageFrontmatterSchema.safeParse(withStrip({ color: 'blue' })).success
    ).toBe(false)
  })

  it('accepts a strip with no secondary CTA', () => {
    expect(grantPageFrontmatterSchema.safeParse(grantPageBase).success).toBe(
      true
    )
  })

  it('accepts both halves', () => {
    const result = grantPageFrontmatterSchema.safeParse(
      withStrip({
        secondaryButtonText: 'Learn more',
        secondaryButtonLink: '/about'
      })
    )
    expect(result.success).toBe(true)
  })

  it('rejects a text-only secondary, pointing at the link', () => {
    const result = grantPageFrontmatterSchema.safeParse(
      withStrip({ secondaryButtonText: 'Learn more' })
    )
    expect(result.success).toBe(false)
    expect(result.error?.issues[0]?.path).toEqual([
      'ctaStrip',
      'secondaryButtonLink'
    ])
  })

  it('rejects a link-only secondary, pointing at the text', () => {
    const result = grantPageFrontmatterSchema.safeParse(
      withStrip({ secondaryButtonLink: '/about' })
    )
    expect(result.success).toBe(false)
    expect(result.error?.issues[0]?.path).toEqual([
      'ctaStrip',
      'secondaryButtonText'
    ])
  })

  it('treats a whitespace-only half as empty, so it rejects the gap', () => {
    const result = grantPageFrontmatterSchema.safeParse(
      withStrip({
        secondaryButtonText: 'Learn more',
        secondaryButtonLink: '  '
      })
    )
    expect(result.success).toBe(false)
  })

  it('treats two whitespace-only halves as no secondary at all', () => {
    const result = grantPageFrontmatterSchema.safeParse(
      withStrip({ secondaryButtonText: '  ', secondaryButtonLink: '  ' })
    )
    expect(result.success).toBe(true)
  })
})

describe('grantPageFrontmatterSchema, the faqSection cta pair', () => {
  const grantPageBase = {
    title: 'A grant',
    pathSlug: 'a-grant',
    description: 'A short description',
    ctaStrip: {
      buttonText: 'Apply now',
      buttonLink: '/apply'
    }
  }

  // Same all-or-nothing rule as the ctaStrip secondary CTA above: the
  // renderer only shows the FAQ section's button when both ctaText and
  // ctaLink are present.
  const withFaqSection = (faqSection: Record<string, unknown>) => ({
    ...grantPageBase,
    faqSection: {
      title: 'FAQs',
      description: 'Common questions',
      items: [
        { question: 'Q1', answer: 'A1' },
        { question: 'Q2', answer: 'A2' }
      ],
      ...faqSection
    }
  })

  it('accepts a faqSection with no cta', () => {
    expect(
      grantPageFrontmatterSchema.safeParse(withFaqSection({})).success
    ).toBe(true)
  })

  it('accepts both halves', () => {
    const result = grantPageFrontmatterSchema.safeParse(
      withFaqSection({ ctaText: 'Contact us', ctaLink: '/contact' })
    )
    expect(result.success).toBe(true)
  })

  it('rejects a text-only cta, pointing at the link', () => {
    const result = grantPageFrontmatterSchema.safeParse(
      withFaqSection({ ctaText: 'Contact us' })
    )
    expect(result.success).toBe(false)
    expect(result.error?.issues[0]?.path).toEqual(['faqSection', 'ctaLink'])
  })

  it('rejects a link-only cta, pointing at the text', () => {
    const result = grantPageFrontmatterSchema.safeParse(
      withFaqSection({ ctaLink: '/contact' })
    )
    expect(result.success).toBe(false)
    expect(result.error?.issues[0]?.path).toEqual(['faqSection', 'ctaText'])
  })

  it('treats a whitespace-only half as empty, so it rejects the gap', () => {
    const result = grantPageFrontmatterSchema.safeParse(
      withFaqSection({ ctaText: 'Contact us', ctaLink: '  ' })
    )
    expect(result.success).toBe(false)
  })

  it('treats two whitespace-only halves as no cta at all', () => {
    const result = grantPageFrontmatterSchema.safeParse(
      withFaqSection({ ctaText: '  ', ctaLink: '  ' })
    )
    expect(result.success).toBe(true)
  })
})

describe('hackathonPageFrontmatterSchema', () => {
  const hackathonPageBase = {
    title: 'Hackathon Overview',
    pathSlug: 'overview',
    description: 'A short description of the Interledger hackathon.'
  }

  it('accepts a page with no hero', () => {
    expect(
      hackathonPageFrontmatterSchema.safeParse(hackathonPageBase).success
    ).toBe(true)
  })

  it('accepts a hero with a single CTA', () => {
    const result = hackathonPageFrontmatterSchema.safeParse({
      ...hackathonPageBase,
      heroTitle: 'Build the Future of Finance in 24 hours',
      heroDescription:
        'Next Hackathon:\n16-17 October 2026 – Medellín, Colombia',
      heroImage: '/img/hackathon/hero.webp',
      heroCtas: [
        {
          text: '<register_your_interest>',
          link: 'https://interledger.app/signup',
          external: true
        }
      ]
    })
    expect(result.success).toBe(true)
  })

  it('rejects a blank heroTitle', () => {
    const result = hackathonPageFrontmatterSchema.safeParse({
      ...hackathonPageBase,
      heroTitle: '   '
    })
    expect(result.success).toBe(false)
  })

  it('rejects more than one hero CTA', () => {
    const result = hackathonPageFrontmatterSchema.safeParse({
      ...hackathonPageBase,
      heroTitle: 'Welcome',
      heroCtas: [
        { text: 'One', link: '/one' },
        { text: 'Two', link: '/two' }
      ]
    })
    expect(result.success).toBe(false)
  })
})

describe('reportFrontmatterSchema', () => {
  const reportBase = {
    title: 'The Role of Stablecoins',
    pathSlug: 'policy-and-advocacy/role-stablecoins',
    section: 'foundation' as const,
    heading: 'The Role of Stablecoins',
    description: 'A short description of the report, 120 to 160 characters.',
    locale: 'en'
  }

  it('accepts a report without authorBios and defaults it to an empty array', () => {
    const parsed = reportFrontmatterSchema.parse(reportBase)
    expect(parsed.authorBios).toEqual([])
  })

  it('accepts a report with multiple full author bios', () => {
    const parsed = reportFrontmatterSchema.parse({
      ...reportBase,
      authorBios: [
        {
          author: 'Jane Doe',
          link: 'https://example.com/jane',
          text: 'A short bio.',
          image: '/uploads/jane.jpg',
          imageAlt: 'Jane Doe headshot'
        },
        { author: 'John Smith' }
      ]
    })
    expect(parsed.authorBios).toHaveLength(2)
    expect(parsed.authorBios[0].link).toBe('https://example.com/jane')
    expect(parsed.authorBios[1].author).toBe('John Smith')
  })

  it('accepts an author bio with only an author', () => {
    const parsed = reportFrontmatterSchema.parse({
      ...reportBase,
      authorBios: [{ author: 'Jane Doe' }]
    })
    expect(parsed.authorBios).toEqual([{ author: 'Jane Doe' }])
  })
})

describe('draft', () => {
  const page = { title: 'T', pathSlug: 'p', description: 'D' }
  const ctaStrip = { buttonText: 'Go', buttonLink: '/go/' }
  const crossSection = { section: 'foundation', locale: 'en' }

  const schemas = [
    ['foundation-blog', foundationBlogFrontmatterSchema, base],
    ['foundation-pages', foundationPageFrontmatterSchema, page],
    ['summit-pages', summitPageFrontmatterSchema, page],
    ['hackathon-pages', hackathonPageFrontmatterSchema, page],
    ['grant-pages', grantPageFrontmatterSchema, { ...page, ctaStrip }],
    [
      'grant-overview-pages',
      grantOverviewPageFrontmatterSchema,
      { ...page, ctaStrip }
    ],
    [
      'profiles',
      profileFrontmatterSchema,
      { pathSlug: 'p', name: 'N', photo: null, ...crossSection }
    ],
    [
      'faqs',
      faqFrontmatterSchema,
      {
        ...page,
        ...crossSection,
        heading: 'H',
        faqSections: [{ heading: 'S', items: [{ question: 'Q', answer: 'A' }] }]
      }
    ],
    [
      'reports',
      reportFrontmatterSchema,
      { ...page, ...crossSection, heading: 'H' }
    ]
  ] as const

  it.each(schemas)('%s defaults draft to false', (_, schema, input) => {
    expect(schema.parse(input).draft).toBe(false)
  })

  it.each(schemas)('%s keeps draft: true', (_, schema, input) => {
    expect(schema.parse({ ...input, draft: true }).draft).toBe(true)
  })

  it.each(schemas)('%s rejects a non-boolean draft', (_, schema, input) => {
    expect(schema.safeParse({ ...input, draft: 'yes' }).success).toBe(false)
  })

  // The podcast page is a single fixed page, out of scope for drafts.
  it('is not part of the podcast page schema', () => {
    const parsed = podcastPageFrontmatterSchema.parse({
      ...podcastPageBase,
      draft: true
    })

    expect(parsed).not.toHaveProperty('draft')
  })
})

// Same rule as `pathSlugFormatError` in cms/src/utils/relativeLinks.ts. A file
// edited in the repo skips the CMS save hook, so the build catches it
// (INTORG-574).
describe('pathSlug format', () => {
  const page = { title: 'T', description: 'D' }

  it.each([
    '/about-us/',
    'about-us',
    '/grant/education/on-campus/',
    '/2025/judges/jane-doe/'
  ])('accepts %j', (pathSlug) => {
    expect(
      foundationPageFrontmatterSchema.safeParse({ ...page, pathSlug }).success
    ).toBe(true)
  })

  it.each([
    '/About-Us/',
    '/about us/',
    '/about_us/',
    '/about--us/',
    '/-about/',
    '/grant//education/',
    '/what-is-web3.0/',
    '/café/',
    '/pdf page? 122%21_13&13ne#ads!/'
  ])('rejects %j', (pathSlug) => {
    const result = foundationPageFrontmatterSchema.safeParse({
      ...page,
      pathSlug
    })
    expect(result.success).toBe(false)
    expect(result.error?.issues[0]?.message).toMatch(
      /^pathSlug can only use lowercase letters/
    )
  })

  // The route adds /es/; a typed one would serve the page at /es/es/….
  it.each(['/es/about-us/', 'es/about-us', '/es/'])(
    'rejects the locale prefix in %j',
    (pathSlug) => {
      const result = foundationPageFrontmatterSchema.safeParse({
        ...page,
        pathSlug
      })
      expect(result.error?.issues.map((issue) => issue.message)).toEqual([
        "pathSlug can't start with /es/: every language uses the English pathSlug, and the Spanish page gets /es/ in front of it automatically"
      ])
    }
  )

  it.each(['/espanol/', '/es-about/', '/grant/es/'])(
    'accepts %j, which only looks like the prefix',
    (pathSlug) => {
      expect(
        foundationPageFrontmatterSchema.safeParse({ ...page, pathSlug }).success
      ).toBe(true)
    }
  )

  it('reports an empty pathSlug only as required', () => {
    const result = foundationPageFrontmatterSchema.safeParse({
      ...page,
      pathSlug: '/'
    })
    expect(result.error?.issues.map((issue) => issue.message)).toEqual([
      'pathSlug is required'
    ])
  })

  it('applies to the cross-section collections too', () => {
    const result = profileFrontmatterSchema.safeParse({
      name: 'N',
      section: 'foundation',
      pathSlug: '/Jane Doe/'
    })
    expect(result.error?.issues).toContainEqual(
      expect.objectContaining({
        path: ['pathSlug'],
        message: expect.stringMatching(/^pathSlug can only use/)
      })
    )
  })
})

// The CMS corrects and checks pathSlug on save with its own copy of the
// segment pattern. The two must match, or a slug the CMS saves fails the build.
describe('pathSlug segment pattern', () => {
  const segmentIn = (file: string) =>
    /const PATH_SLUG_SEGMENT = '([^']+)'/.exec(
      readFileSync(new URL(file, import.meta.url), 'utf8')
    )?.[1]

  it('is the same in the CMS and in the content schema', () => {
    const cms = segmentIn('../../cms/src/utils/relativeLinks.ts')
    expect(cms).toBeTruthy()
    expect(segmentIn('./content.ts')).toBe(cms)
  })
})
