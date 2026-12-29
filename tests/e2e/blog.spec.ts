import { test, expect } from '@playwright/test'
import { BlogIndexPage, BlogPostPage } from '../pages/BlogPages'
import { fetchBlogIndex } from '../utils/blogIndex'

test.describe('Blog', () => {
  test('listing shows posts and links to the next page', async ({ page }) => {
    const blog = new BlogIndexPage(page)
    await blog.goto()
    await expect(blog.mainHeading).toBeVisible()
    await expect(blog.postLinks.first()).toBeVisible()
    await expect(blog.postLinks.first()).toHaveAttribute(
      'href',
      /^\/blog\/.+\/$/
    )

    const firstPageHrefs = await blog.postHrefs()
    await blog.nextPageLink.click()
    await expect(page).toHaveURL(/\/blog\/2\/$/)
    await expect(blog.postLinks.first()).toBeVisible()
    expect(await blog.postHrefs()).not.toEqual(firstPageHrefs)
  })

  test('a post card opens its post', async ({ page }) => {
    const blog = new BlogIndexPage(page)
    const post = new BlogPostPage(page)
    await blog.goto()
    const href = await blog.postLinks.first().getAttribute('href')
    await blog.postLinks.first().click()
    await expect(page).toHaveURL(href ?? '')
    await expect(post.title).toBeVisible()
    await expect(post.publishedDate).toHaveAttribute(
      'datetime',
      /^\d{4}-\d{2}-\d{2}/
    )
  })

  test('a post from the search index shows its title', async ({
    page,
    request
  }) => {
    const [entry] = (await fetchBlogIndex(request)).filter(
      (post) => post.locale === 'en'
    )
    expect(entry, 'the index has no EN post').toBeDefined()

    const response = await page.goto(entry.postPath)
    expect(response?.status()).toBe(200)
    await expect(new BlogPostPage(page).title).toHaveText(entry.title)
  })
})
