import type { Locator, Page } from '@playwright/test'
import { type Locale, uiString } from '../utils/siteData'

/** Page Object for the blog listing (`/blog/` and its pages). */
export class BlogIndexPage {
  readonly page: Page
  readonly mainHeading: Locator
  /**
   * Title links of the post cards in the paged list. Featured cards above the
   * list are not included. The card's overlay link is aria-hidden.
   */
  readonly postLinks: Locator
  readonly nextPageLink: Locator

  constructor(page: Page, locale: Locale = 'en') {
    this.page = page
    const main = page.getByRole('main')
    this.mainHeading = main.getByRole('heading', { level: 1 })
    this.postLinks = main
      .getByRole('list', { name: uiString('aria.blog.posts_list', locale) })
      .getByRole('heading', { level: 3 })
      .getByRole('link')
      .filter({ visible: true })
    this.nextPageLink = page
      .getByRole('navigation', {
        name: uiString('pagination.pages', locale, {
          label: uiString('blog.foundation.title', locale)
        })
      })
      .getByRole('link', {
        name: uiString('pagination.next', locale),
        exact: true
      })
  }

  async goto(path = '/blog/'): Promise<void> {
    await this.page.goto(path)
  }

  async postHrefs(): Promise<(string | null)[]> {
    return this.postLinks.evaluateAll((links) =>
      links.map((link) => link.getAttribute('href'))
    )
  }
}

/** Page Object for one blog post. */
export class BlogPostPage {
  readonly page: Page
  readonly article: Locator
  readonly title: Locator
  readonly publishedDate: Locator

  constructor(page: Page) {
    this.page = page
    this.article = page.getByRole('main').getByRole('article')
    this.title = this.article.getByRole('heading', { level: 1 })
    this.publishedDate = this.article.locator('time[itemprop="datePublished"]')
  }
}
