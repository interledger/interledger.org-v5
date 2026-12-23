import type { Locator, Page } from '@playwright/test'
import { uiString } from '../utils/siteData'

/** Page Object for the blog listing (`/blog/` and its pages). */
export class BlogIndexPage {
  readonly page: Page
  readonly mainHeading: Locator
  /** Title links of the post cards. The card's overlay link is aria-hidden. */
  readonly postLinks: Locator
  readonly nextPageLink: Locator

  constructor(page: Page) {
    this.page = page
    const main = page.getByRole('main')
    this.mainHeading = main.getByRole('heading', { level: 1 })
    this.postLinks = main
      .getByRole('heading', { level: 3 })
      .getByRole('link')
      .filter({ visible: true })
    this.nextPageLink = page
      .getByRole('navigation', {
        name: uiString('pagination.pages', 'en', {
          label: uiString('blog.foundation.title')
        })
      })
      .getByRole('link', { name: uiString('pagination.next'), exact: true })
  }

  async goto(path = '/blog/'): Promise<void> {
    await this.page.goto(path)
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
