import { test, expect } from '@playwright/test'
import { BlogIndexPage } from '../pages/BlogPages'
import { BlogSearchPage, GranteeSearchPage } from '../pages/SearchPages'
import { type BlogIndexEntry, fetchBlogIndex } from '../utils/blogIndex'
import {
  type GranteeIndexEntry,
  fetchGranteeIndex,
  granteeIndexPath
} from '../utils/granteeIndex'
import {
  findBlogCategoryCase,
  findGranteeYearCase
} from '../utils/filterQueries'
import type { Locale } from '../utils/siteData'

const LOCALES: Locale[] = ['en', 'es']
/** A query that no title, description or body contains. */
const NO_MATCH_QUERY = 'zqxjv-no-match-e2e'
const HTTP_SERVER_ERROR = 500

/** The first post in `locale` that has a category. */
function pickBlogPost(posts: BlogIndexEntry[], locale: Locale): BlogIndexEntry {
  const post = posts.find(
    (entry) => entry.locale === locale && entry.categories.length > 0
  )
  if (!post) throw new Error(`The blog index has no ${locale} post`)
  return post
}

/** The first grantee in the index. */
function pickGrantee(grantees: GranteeIndexEntry[]): GranteeIndexEntry {
  const [grantee] = grantees
  if (!grantee) throw new Error('The grantee index is empty')
  return grantee
}

test.describe('Blog search', () => {
  for (const locale of LOCALES) {
    test(`a post title finds the post (${locale})`, async ({
      page,
      request
    }) => {
      const post = pickBlogPost(await fetchBlogIndex(request), locale)
      const search = new BlogSearchPage(page, locale)
      const { nextPageLink } = new BlogIndexPage(page, locale)
      await search.goto()
      await expect(nextPageLink).toBeVisible()
      await search.search(post.title)

      await expect(
        search.results.locator(`a[href="${post.postPath}"]`).first()
      ).toBeVisible()
      await expect(search.pagedList).toBeHidden()
      await expect(nextPageLink).toBeHidden()
    })
  }

  test('a query with no match shows the empty state', async ({ page }) => {
    const search = new BlogSearchPage(page)
    await search.goto()
    await search.search(NO_MATCH_QUERY)

    await expect(search.message('blog.search.empty')).toBeVisible()
    await expect(search.announcement).toHaveText(
      search.text('blog.search.empty')
    )
    await expect(search.results).toBeHidden()
  })

  test('a failed index request shows the error state', async ({ page }) => {
    await page.route(`**${BlogSearchPage.INDEX_PATH}`, (route) =>
      route.fulfill({ status: HTTP_SERVER_ERROR })
    )
    const search = new BlogSearchPage(page)
    await search.goto()
    await search.search(NO_MATCH_QUERY)

    await expect(search.message('blog.search.error')).toBeVisible()
    await expect(search.announcement).toHaveText(
      search.text('blog.search.error')
    )
    // The search fails closed: the static listing stays on screen.
    await expect(search.pagedList).toBeVisible()
  })

  test('a category pill keeps the query and removes posts outside it', async ({
    page,
    request
  }) => {
    const found = findBlogCategoryCase(await fetchBlogIndex(request))
    if (!found)
      throw new Error('No query matches posts in and out of a category')
    const { query, inside, outside, category } = found
    const search = new BlogSearchPage(page)
    const postLink = (path: string) =>
      search.results.locator(`a[href="${path}"]`).first()
    await search.goto()
    await search.search(query)
    await expect(postLink(inside.postPath)).toBeVisible()
    await expect(postLink(outside.postPath)).toBeVisible()

    const label = await search.categoryLabel(category)
    await search.categoryFilter
      .getByRole('link', { name: label, exact: true })
      .click()

    await expect(page).toHaveURL(/\/category\//)
    await expect(search.searchBox).toHaveValue(query)
    await expect(postLink(inside.postPath)).toBeVisible()
    await expect(postLink(outside.postPath)).toHaveCount(0)
  })
})

test.describe('Grantee search', () => {
  for (const locale of LOCALES) {
    test(`a grantee name finds the grantee (${locale})`, async ({
      page,
      request
    }) => {
      const grantee = pickGrantee(await fetchGranteeIndex(request, locale))
      const search = new GranteeSearchPage(page, locale)
      await search.goto()
      await search.search(grantee.name)

      await expect(search.grantee(grantee.name)).toBeVisible()
    })
  }

  test('a query with no match shows the empty state', async ({ page }) => {
    const search = new GranteeSearchPage(page)
    await search.goto()
    await search.search(NO_MATCH_QUERY)

    await expect(search.message('grantee.empty')).toBeVisible()
    await expect(search.list).toBeHidden()
  })

  test('a failed index request shows the error state', async ({ page }) => {
    await page.route(`**${granteeIndexPath('en')}`, (route) =>
      route.fulfill({ status: HTTP_SERVER_ERROR })
    )
    const search = new GranteeSearchPage(page)
    await search.goto()
    await search.search(NO_MATCH_QUERY)

    await expect(page.getByRole('alert')).toHaveText(
      search.text('grantee.search.error')
    )
  })

  test('the year filter keeps the query and removes grantees outside it, and clear restores the list', async ({
    page,
    request
  }) => {
    const found = findGranteeYearCase(await fetchGranteeIndex(request, 'en'))
    if (!found)
      throw new Error('No query matches grantees in and out of a year')
    const { query, inside, outside, year } = found
    const search = new GranteeSearchPage(page)
    await search.goto()
    await search.search(query)
    await expect(search.grantee(inside.name)).toBeVisible()
    await expect(search.grantee(outside.name)).toBeVisible()

    await search.yearFilter.click()
    await search.main.getByRole('link', { name: year, exact: true }).click()

    // Compared as text: a year is data, so it never becomes a pattern.
    await page.waitForURL((url) => url.pathname.endsWith(`/${year}/`))
    await expect(search.searchBox).toHaveValue(query)
    await expect(search.grantee(inside.name)).toBeVisible()
    await expect(search.grantee(outside.name)).toHaveCount(0)

    await search.clearButton.click()
    await expect(search.searchBox).toHaveValue('')
    await expect(page).not.toHaveURL(/[?&]q=/)
    await expect(search.list).toBeVisible()
  })
})
