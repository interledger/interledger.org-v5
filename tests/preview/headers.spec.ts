import { test, expect } from '@playwright/test'
import { fetchBlogIndex } from '../utils/blogIndex'
import {
  expectedHeader,
  headerRuleMatches,
  readHeaderRules
} from '../utils/netlifyRules'
import { linkedUrls, publicFileUnder } from '../utils/pageUrls'
import { speakerYears } from '../utils/syncedData'

/** Netlify drops the spaces after commas, so compare without whitespace. */
function normalized(value: string | undefined): string {
  return (value ?? '').replace(/\s+/g, '').toLowerCase()
}

test.describe('Response headers on the deploy preview', () => {
  test('pages are kept out of search results', async ({ request }) => {
    const response = await request.get('/')
    // Set for every context except production by netlify/plugins/robots-header.
    expect(response.headers()['x-robots-tag']).toContain('noindex')
  })

  test('each [[headers]] rule in netlify.toml applies', async ({ request }) => {
    const [post] = await fetchBlogIndex(request)
    const latestYear = speakerYears().at(-1)
    // Pages that link to files under most of the rule paths.
    const pages = [
      '/',
      '/blog/',
      post?.postPath,
      `/summit/${latestYear}/speakers/`
    ]
    const urls = await linkedUrls(
      request,
      pages.filter((path): path is string => Boolean(path))
    )
    const rules = readHeaderRules()

    for (const rule of rules) {
      if (!rule.for.endsWith('*')) {
        test.info().annotations.push({
          type: 'skipped rule',
          description: `${rule.for}: an SSR preview route that needs a document id`
        })
        continue
      }
      const prefix = rule.for.slice(0, -1)
      const sample =
        rule.for === '/*'
          ? '/'
          : (urls.find((url) => headerRuleMatches(rule, url.split('?')[0])) ??
            publicFileUnder(prefix))
      if (!sample) {
        test.info().annotations.push({
          type: 'skipped rule',
          description: `${rule.for}: no sampled page links to a file under it, and public/ has none`
        })
        continue
      }
      const response = await request.get(sample)
      for (const header of Object.keys(rule.values)) {
        expect
          .soft(
            normalized(response.headers()[header.toLowerCase()]),
            `${header} on ${sample}`
          )
          .toBe(normalized(expectedHeader(rules, sample.split('?')[0], header)))
      }
    }
  })
})
