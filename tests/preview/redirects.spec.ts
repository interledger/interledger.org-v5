import { test, expect, type APIRequestContext } from '@playwright/test'
import redirectConfigJson from '../../src/config/redirects.json' with { type: 'json' }
import { REDIRECT_CATEGORIES } from '../../src/types/redirects'
import { parseRedirectConfig } from '../../src/utils/shared/redirects'
import {
  expectedRedirect,
  readRedirectRules,
  samplePath
} from '../utils/netlifyRules'

const HTTP_NOT_FOUND = 404

/** Requests `path` without following a redirect. */
async function firstResponse(request: APIRequestContext, path: string) {
  return request.get(path, { maxRedirects: 0 })
}

/** A redirect target resolved against the preview, to compare two forms. */
function absolute(target: string, base: string): string {
  return new URL(target, base).href
}

test.describe('Redirects on the deploy preview', () => {
  const config = parseRedirectConfig(redirectConfigJson)
  if (config instanceof Error) throw config

  // One sample per Strapi redirect category: the first enabled rule.
  for (const category of REDIRECT_CATEGORIES) {
    const rule = config[category].find(({ enabled }) => enabled !== false)
    if (!rule) continue
    test(`redirects.json (${category}): ${rule.source}`, async ({
      request
    }) => {
      const response = await firstResponse(request, rule.source)
      expect(response.status()).toBe(rule.status)
      expect(
        absolute(response.headers()['location'] ?? '', response.url())
      ).toBe(absolute(rule.destination, response.url()))
    })
  }

  const rules = readRedirectRules()
  for (const rule of rules) {
    const path = samplePath(rule)
    test(`_redirects: ${rule.from}`, async ({ request }) => {
      // An earlier rule can match this sample first. Netlify uses that one.
      const expected = expectedRedirect(rules, path)
      expect(expected, `no rule matches ${path}`).not.toBeNull()
      if (!expected) return

      const response = await firstResponse(request, path)
      expect(response.status()).toBe(expected.status)
      if (expected.status === HTTP_NOT_FOUND) return
      expect(
        absolute(response.headers()['location'] ?? '', response.url())
      ).toBe(absolute(expected.target, response.url()))
    })
  }
})
