import { test, expect } from '@playwright/test'
import { BlogIndexPage } from '../pages/BlogPages'
import { BlogSearchPage, GranteeSearchPage } from '../pages/SearchPages'
import { type BlogIndexEntry, fetchBlogIndex } from '../utils/blogIndex'
import {
  type GranteeIndexEntry,
  fetchGranteeIndex,
  granteeIndexPath
} from '../utils/granteeIndex'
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

/** The first grantee that has a project with a year. */
function pickGrantee(grantees: GranteeIndexEntry[]): {
  grantee: GranteeIndexEntry
  year: string
} {
  for (const grantee of grantees) {
    const year = grantee.projects.find((project) => project.year)?.year
    if (year) return { grantee, year }
  }
  throw new Error('The grantee index has no grantee with a project year')
}

test.describe('Blog search', () => {
  for (const locale of LOCALES) {
    test(`a post title finds the post (${locale})`, async ({
      page,
      request
    }) => {
      const post = pickBlogPost(await fetchBlogIndex(request), locale)
      const search = new BlogSearchPage(page, locale)
      await search.goto()
      await search.search(post.title)

      await expect(
        search.results.locator(`a[href="${post.postPath}"]`).first()
      ).toBeVisible()
      await expect(search.pagedList).toBeHidden()
      await expect(new BlogIndexPage(page).nextPageLink).toBeHidden()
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

  test('a category pill keeps the query and narrows the results', async ({
    page,
    request
  }) => {
    const post = pickBlogPost(await fetchBlogIndex(request), 'en')
    const search = new BlogSearchPage(page)
    await search.goto()
    await search.search(post.title)

    const label = await search.categoryLabel(post.categories[0])
    await search.categoryFilter
      .getByRole('link', { name: label, exact: true })
      .click()

    await expect(page).toHaveURL(/\/category\//)
    await expect(search.searchBox).toHaveValue(post.title)
    await expect(
      search.results.locator(`a[href="${post.postPath}"]`).first()
    ).toBeVisible()
  })
})

test.describe('Grantee search', () => {
  for (const locale of LOCALES) {
    test(`a grantee name finds the grantee (${locale})`, async ({
      page,
      request
    }) => {
      const { grantee } = pickGrantee(await fetchGranteeIndex(request, locale))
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

  test('the year filter keeps the query, and clear restores the list', async ({
    page,
    request
  }) => {
    const { grantee, year } = pickGrantee(
      await fetchGranteeIndex(request, 'en')
    )
    const search = new GranteeSearchPage(page)
    await search.goto()
    await search.search(grantee.name)

    await search.yearFilter.click()
    await search.main.getByRole('link', { name: year, exact: true }).click()

    await expect(page).toHaveURL(new RegExp(`/${year}/`))
    await expect(search.searchBox).toHaveValue(grantee.name)
    await expect(search.grantee(grantee.name)).toBeVisible()

    await search.clearButton.click()
    await expect(search.searchBox).toHaveValue('')
    await expect(page).not.toHaveURL(/[?&]q=/)
    await expect(search.list).toBeVisible()
  })
})
