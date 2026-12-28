import type { APIRequestContext } from '@playwright/test'
import type { BlogSearchEntry } from '@/types/blog'

/** The fields of `/blog-search-index.json` that the tests use. */
export type BlogIndexEntry = Pick<
  BlogSearchEntry,
  'title' | 'postPath' | 'locale' | 'categories' | 'searchText'
>

/**
 * Posts in the deployed blog search index. The index is built from the same
 * content as the pages, so a test can pick a real post without naming one.
 */
export async function fetchBlogIndex(
  request: APIRequestContext
): Promise<BlogIndexEntry[]> {
  const response = await request.get('/blog-search-index.json')
  if (!response.ok()) {
    throw new Error(`blog-search-index.json returned ${response.status()}`)
  }
  return response.json()
}
