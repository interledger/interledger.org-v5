import type { Locator, Page } from '@playwright/test'
import { type Locale, type UiKey, uiString } from '../utils/siteData'
import { localizedPath } from '../utils/urls'

/** Parts that the blog and grantee searches share. */
abstract class SearchPage {
  readonly page: Page
  readonly locale: Locale
  readonly main: Locator
  readonly searchBox: Locator

  protected constructor(page: Page, locale: Locale, searchLabel: UiKey) {
    this.page = page
    this.locale = locale
    this.main = page.getByRole('main')
    this.searchBox = this.main.getByRole('searchbox', {
      name: this.text(searchLabel)
    })
  }

  text(key: UiKey): string {
    return uiString(key, this.locale)
  }

  /**
   * Text that the page shows for the UI string `key`. The live region that
   * announces the same text to screen readers is left out: see `announcement`.
   */
  message(key: UiKey): Locator {
    return this.main
      .getByText(this.text(key), { exact: true })
      .and(this.main.locator(':not([role="status"])'))
  }

  /** The live region that announces search outcomes to screen readers. */
  get announcement(): Locator {
    return this.page.getByRole('status')
  }

  /** Types `query` and waits until the URL carries it. The page trims it. */
  async search(query: string): Promise<void> {
    await this.searchBox.fill(query)
    await this.page.waitForURL(
      (url) => url.searchParams.get('q') === query.trim()
    )
  }
}

/** Search on the blog listing. Results replace the paged list. */
export class BlogSearchPage extends SearchPage {
  static readonly INDEX_PATH = '/blog-search-index.json'
  readonly results: Locator
  readonly pagedList: Locator
  readonly categoryFilter: Locator

  constructor(page: Page, locale: Locale = 'en') {
    super(page, locale, 'blog.search.label')
    this.results = this.main.getByRole('list', {
      name: this.text('aria.blog.search_results')
    })
    this.pagedList = this.main.getByRole('list', {
      name: this.text('aria.blog.posts_list')
    })
    this.categoryFilter = this.main.getByRole('list', {
      name: this.text('blog.filter.category.label')
    })
  }

  async goto(): Promise<void> {
    await this.page.goto(localizedPath('/blog/', this.locale))
  }

  /** The pill label of a raw category term, as the page maps it. */
  async categoryLabel(term: string): Promise<string> {
    const labels = await this.page
      .locator('[data-blog-search-root]')
      .getAttribute('data-category-labels')
    const label = (JSON.parse(labels ?? '{}') as Record<string, string>)[term]
    return label ?? term
  }
}

/** Search on the grantee directory. The page has no pagination. */
export class GranteeSearchPage extends SearchPage {
  static readonly PATH = '/grant/grantee-directory/'
  /** The visible grantee list: the static list or the search results. */
  readonly list: Locator
  readonly clearButton: Locator
  readonly yearFilter: Locator

  constructor(page: Page, locale: Locale = 'en') {
    super(page, locale, 'grantee.search.label')
    this.list = this.main.getByRole('list', {
      name: this.text('aria.grantee.list')
    })
    this.clearButton = this.main.getByRole('button', {
      name: this.text('grantee.search.clear')
    })
    this.yearFilter = this.main.locator('summary').filter({
      hasText: this.text('grantee.filter.year')
    })
  }

  async goto(): Promise<void> {
    await this.page.goto(localizedPath(GranteeSearchPage.PATH, this.locale))
  }

  /**
   * A grantee's name heading in the visible list. Project names are lower
   * headings, and a project can carry its grantee's name.
   */
  grantee(name: string): Locator {
    return this.list.getByRole('heading', { level: 3, name, exact: true })
  }
}
