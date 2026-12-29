import { test, expect } from '@playwright/test'
import { readEveryPage } from '../pages/PagedListing'
import { GranteeSearchPage } from '../pages/SearchPages'
import { uiString } from '../utils/siteData'
import {
  listedGrantees,
  speakerYears,
  speakersForYear
} from '../utils/syncedData'

/** Names in a stable order, to compare a page with the data. */
function sortedNames(names: string[]): string[] {
  return names.map((name) => name.trim()).sort()
}

test.describe('Data from the Sessionize and Airtable syncs', () => {
  // The data is the same in every browser, so one browser checks it.
  test.skip(
    ({ browserName }) => browserName !== 'chromium',
    'Synced data does not depend on the browser'
  )

  for (const year of speakerYears()) {
    test(`the ${year} speakers pages show every speaker with a photo`, async ({
      page,
      request
    }) => {
      const cards = page
        .getByRole('main')
        .getByRole('region', { name: uiString('summit.speakers') })
        .getByRole('listitem')

      const pages = await readEveryPage(
        page,
        `/summit/${year}/speakers/`,
        async () => ({
          names: await cards.getByRole('heading').allInnerTexts(),
          photos: await cards
            .locator('img')
            .evaluateAll((images) =>
              images.map((image) => image.getAttribute('src') ?? '')
            )
        })
      )

      const names = pages.flatMap((listing) => listing.names)
      const photos = pages.flatMap((listing) => listing.photos)
      expect(sortedNames(names)).toEqual(
        sortedNames(speakersForYear(year).map((speaker) => speaker.fullName))
      )
      // One photo per card. A speaker with no Sessionize photo gets the
      // placeholder image, which must load too.
      expect(photos).toHaveLength(names.length)
      for (const src of new Set(photos)) {
        const response = await request.get(src)
        expect(response.status(), src).toBe(200)
        expect(response.headers()['content-type'], src).toMatch(/^image\//)
      }
    })
  }

  test('the grantee directory shows every grantee from Airtable', async ({
    page
  }) => {
    const directory = new GranteeSearchPage(page)
    const pages = await readEveryPage(page, GranteeSearchPage.PATH, () =>
      directory.list.getByRole('heading', { level: 3 }).allInnerTexts()
    )

    expect(sortedNames(pages.flat())).toEqual(
      sortedNames(listedGrantees().map((grantee) => grantee.name))
    )
  })

  test('a grantee card shows its projects from Airtable', async ({ page }) => {
    const directory = new GranteeSearchPage(page)
    await directory.goto()
    const card = directory.list.locator(':scope > li').first()
    const name = (
      await card.getByRole('heading', { level: 3 }).innerText()
    ).trim()
    const grantee = listedGrantees().find((entry) => entry.name === name)
    expect(grantee, `${name} is not in grantee-profiles.json`).toBeDefined()
    if (!grantee) return

    const projects = card.getByRole('list', {
      name: directory.text('aria.grantee.projects')
    })
    await expect(projects.locator(':scope > li')).toHaveCount(
      grantee.projects.length
    )
    for (const project of grantee.projects) {
      const item = projects.locator(':scope > li').filter({
        has: page.getByRole('heading', { name: project.name, exact: true })
      })
      await expect(item).toHaveCount(1)
      if (project.program) await expect(item).toContainText(project.program)
    }
  })
})
