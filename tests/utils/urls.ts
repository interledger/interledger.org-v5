import type { Locale } from './siteData'

/** Shared path constants for E2E specs and Page Objects. */

/** Path that is not in any content collection or static route. */
export const NONEXISTENT_PATH = '/this-page-definitely-does-not-exist/'

/** A page that stands for one main template, and the status it must return. */
export interface TemplatePage {
  path: string
  status: number
}

/**
 * One page per main template. Paths are routes from code, not content.
 * A spec checks the status first, so that it tests the template it names
 * and not the 404 page.
 */
export const TEMPLATE_PAGES: TemplatePage[] = [
  { path: '/', status: 200 },
  { path: '/about-us/', status: 200 },
  { path: '/blog/', status: 200 },
  { path: '/grant/grantee-directory/', status: 200 },
  { path: '/contact/', status: 200 },
  { path: '/summit/', status: 200 },
  { path: '/hackathon/overview/', status: 200 },
  { path: '/es/', status: 200 },
  { path: NONEXISTENT_PATH, status: 404 }
]

/** `path` with the locale prefix that the site uses for `locale`. */
export function localizedPath(path: string, locale: Locale): string {
  return locale === 'en' ? path : `/${locale}${path}`
}
