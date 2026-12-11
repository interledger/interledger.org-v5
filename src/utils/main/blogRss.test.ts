import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { getRssString } from '@astrojs/rss'
import type { CollectionEntry } from 'astro:content'

// `./blogRss` -> `./i18` -> `./locales` reaches into Astro's virtual modules
// for i18n config, and `./blogPosts` calls the `astro:content` getCollection
// export directly — mock both (same convention as blogSearch.test.ts).
vi.mock('astro:config/client', () => ({
  i18n: { locales: ['en', 'es'], defaultLocale: 'en' }
}))
vi.mock('astro:i18n', () => ({
  toCodes: (locales: string[]) => locales
}))
// Defaults to `[]` because `./i18` -> `./translatePath` -> `./translationMapData`
// awaits buildMap() at module load, which calls getCollection for every
// collection before any test body runs.
const getCollectionMock = vi.fn().mockResolvedValue([])
vi.mock('astro:content', async () => {
  const { z } = await import('zod')
  return { z, getCollection: getCollectionMock }
})

const { BLOG_RSS_TITLE, getBlogRssFeed, toBlogRssItem } =
  await import('./blogRss')
const { setPublishGateForTests } = await import('./gatedCollection')

type Entry = CollectionEntry<'foundation-blog'>

const SITE = new URL('https://interledger.org')

interface FakePost {
  slug: string
  date: string
  title?: string
  description?: string
  categories?: string[]
  locale?: string
  draft?: boolean
}

// Minimal stand-in for a content collection entry; only the fields the feed
// and the publish gate read are populated.
function makePost(post: FakePost): Entry {
  return {
    id: post.slug,
    body: 'Body copy.',
    data: {
      title: post.title ?? post.slug,
      description: post.description ?? `${post.slug} description`,
      pathSlug: post.slug,
      date: new Date(post.date),
      categories: post.categories ?? [],
      locale: post.locale ?? 'en',
      draft: post.draft ?? false,
      featured: false,
      legacy: false,
      articleBios: [],
      relatedArticles: []
    }
  } as unknown as Entry
}

async function feedLinks(): Promise<string[]> {
  const { items } = await getBlogRssFeed(SITE)
  return (items as { link?: string }[]).map((item) => item.link ?? '')
}

describe('toBlogRssItem', () => {
  it('maps title, description, date and categories', () => {
    const item = toBlogRssItem(
      makePost({
        slug: 'hello-world',
        date: '2026-03-04',
        title: 'Hello world',
        description: 'A first post.',
        categories: ['News']
      }),
      SITE
    )

    expect(item).toEqual({
      title: 'Hello world',
      description: 'A first post.',
      pubDate: new Date('2026-03-04'),
      link: 'https://interledger.org/blog/hello-world/',
      categories: ['News']
    })
  })

  it('links absolutely to the given site, whatever the post path', () => {
    const item = toBlogRssItem(
      makePost({ slug: 'what-is-web3.0', date: '2026-01-01' }),
      new URL('https://staging.example.org/')
    )

    // The trailing slash matters: a dot in the slug must not make the
    // post look like a file.
    expect(item.link).toBe('https://staging.example.org/blog/what-is-web3.0/')
  })
})

describe('getBlogRssFeed', () => {
  beforeEach(() => {
    getCollectionMock.mockReset()
    getCollectionMock.mockResolvedValue([])
  })

  it('describes the English blog channel', async () => {
    const feed = await getBlogRssFeed(SITE)

    expect(feed.title).toBe('Interledger Foundation Blog')
    expect(feed.title).toBe(BLOG_RSS_TITLE)
    expect(feed.description).toMatch(/^Interledger Foundation brings you/)
    expect(feed.site).toBe(SITE)
    expect(feed.customData).toContain('<language>en</language>')
    expect(feed.customData).toContain(
      '<atom:link href="https://interledger.org/rss.xml" rel="self" type="application/rss+xml"/>'
    )
    expect(feed.xmlns).toEqual({ atom: 'http://www.w3.org/2005/Atom' })
  })

  it('has no items when there are no posts', async () => {
    const feed = await getBlogRssFeed(SITE)

    expect(feed.items).toEqual([])
  })

  it('lists English posts only, newest first', async () => {
    // Glob order is oldest-first for date-prefixed files, so the input is
    // deliberately not sorted.
    getCollectionMock.mockResolvedValue([
      makePost({ slug: 'older', date: '2026-01-01' }),
      makePost({ slug: 'spanish', date: '2026-03-01', locale: 'es' }),
      makePost({ slug: 'newest', date: '2026-04-01' }),
      makePost({ slug: 'middle', date: '2026-02-01' })
    ])

    expect(await feedLinks()).toEqual([
      'https://interledger.org/blog/newest/',
      'https://interledger.org/blog/middle/',
      'https://interledger.org/blog/older/'
    ])
  })

  describe('publish gate', () => {
    const NOW = new Date('2026-09-18T09:30:00.000Z')
    const POSTS = [
      makePost({ slug: 'live', date: '2026-09-01' }),
      makePost({ slug: 'scheduled', date: '2026-12-01' }),
      makePost({ slug: 'draft', date: '2026-08-01', draft: true })
    ]

    afterEach(() => {
      setPublishGateForTests(null)
    })

    it('leaves out drafts and future-dated posts on production', async () => {
      setPublishGateForTests({
        hideFuturePosts: true,
        hideDrafts: true,
        now: NOW
      })
      getCollectionMock.mockResolvedValue(POSTS)

      expect(await feedLinks()).toEqual(['https://interledger.org/blog/live/'])
    })

    it('keeps them everywhere else, so staging can preview the feed', async () => {
      setPublishGateForTests({
        hideFuturePosts: false,
        hideDrafts: false,
        now: NOW
      })
      getCollectionMock.mockResolvedValue(POSTS)

      expect(await feedLinks()).toEqual([
        'https://interledger.org/blog/scheduled/',
        'https://interledger.org/blog/live/',
        'https://interledger.org/blog/draft/'
      ])
    })
  })

  it('renders to RSS 2.0 XML with escaped text', async () => {
    getCollectionMock.mockResolvedValue([
      makePost({
        slug: 'fees',
        date: '2026-05-06T00:00:00.000Z',
        title: 'Fees & <limits>',
        description: 'Rates "now" & later',
        categories: ['News']
      })
    ])

    const xml = await getRssString(await getBlogRssFeed(SITE))

    expect(xml).toContain('<rss version="2.0"')
    expect(xml).toContain('xmlns:atom="http://www.w3.org/2005/Atom"')
    expect(xml).toContain('<title>Fees &amp; &lt;limits&gt;</title>')
    expect(xml).toContain('<link>https://interledger.org/blog/fees/</link>')
    expect(xml).toContain(
      '<guid isPermaLink="true">https://interledger.org/blog/fees/</guid>'
    )
    expect(xml).toContain('<pubDate>Wed, 06 May 2026 00:00:00 GMT</pubDate>')
    expect(xml).toContain('<category>News</category>')
    expect(xml).not.toContain('<limits>')
  })
})
