import type { RSSFeedItem, RSSOptions } from '@astrojs/rss'
import type { CollectionEntry } from 'astro:content'
import { getBlogPosts } from './blogPosts'
import { defaultLocale, useTranslations } from './i18'
import { getBlogPostPath } from './translatePath'

/** Where the blog feed is served. A file, not a page, so no trailing slash. */
export const BLOG_RSS_PATH = '/rss.xml'

const t = useTranslations(defaultLocale)

/**
 * The feed's channel title. The `<head>` discovery link reuses it, so RSS
 * readers show the same name before and after subscribing.
 */
export const BLOG_RSS_TITLE = `${t('site.title.foundation')} ${t('blog.foundation.title')}`

const ATOM_NAMESPACE = 'http://www.w3.org/2005/Atom'

/**
 * One feed entry. The link is built absolute here rather than left for
 * `@astrojs/rss` to resolve, so the URL in the feed is exactly the post's
 * canonical address on `site`, never one the library re-normalised.
 */
export function toBlogRssItem(
  post: CollectionEntry<'foundation-blog'>,
  site: URL
): RSSFeedItem {
  const { title, description, date, categories } = post.data

  return {
    title,
    description,
    pubDate: date,
    link: new URL(getBlogPostPath(post), site).href,
    categories
  }
}

/**
 * The English blog feed: title, description and entries.
 *
 * Posts come from `getBlogPosts`, the gated reader, so the feed matches the
 * blog listing: newest first, and on production without drafts or posts dated
 * after the build. Spanish posts are left out; a Spanish feed would be its own
 * file.
 */
export async function getBlogRssFeed(site: URL): Promise<RSSOptions> {
  const posts = await getBlogPosts({ locale: defaultLocale })
  const feedUrl = new URL(BLOG_RSS_PATH, site).href

  return {
    title: BLOG_RSS_TITLE,
    description: t('blog.foundation.description'),
    site,
    items: posts.map((post) => toBlogRssItem(post, site)),
    xmlns: { atom: ATOM_NAMESPACE },
    // `atom:link rel="self"` is what feed validators ask for: it lets a reader
    // find the feed's own address from a copy of it.
    customData: [
      `<language>${defaultLocale}</language>`,
      `<atom:link href="${feedUrl}" rel="self" type="application/rss+xml"/>`
    ].join('')
  }
}
