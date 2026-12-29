import type { Locator, Page } from '@playwright/test'
import { uiString } from '../utils/siteData'

/**
 * A listing split over pages by the shared `Pagination` component. Each page
 * is read with `readPage`, and the results of all pages are returned in order.
 */
export async function readEveryPage<T>(
  page: Page,
  firstPath: string,
  readPage: () => Promise<T>
): Promise<T[]> {
  const nextLink: Locator = page
    .getByRole('main')
    .getByRole('link', { name: uiString('pagination.next'), exact: true })
  const results: T[] = []
  let path: string | null = firstPath
  while (path) {
    await page.goto(path)
    results.push(await readPage())
    // A disabled Next link has no href, so the loop stops on the last page.
    path =
      (await nextLink.count()) > 0 ? await nextLink.getAttribute('href') : null
  }
  return results
}
