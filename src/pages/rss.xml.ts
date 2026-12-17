import rss from '@astrojs/rss'
import type { APIRoute } from 'astro'
import { getBlogRssFeed } from '@/utils'

export const GET: APIRoute = async ({ site }) => {
  // `site` is set in astro.config.mjs. Without it every link in the feed would
  // be relative, which RSS readers cannot follow, so fail the build instead.
  if (!site) {
    throw new Error('rss.xml: `site` must be set in astro.config.mjs')
  }

  return rss(await getBlogRssFeed(site))
}
