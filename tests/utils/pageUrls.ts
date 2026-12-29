import { readdirSync } from 'node:fs'
import path from 'node:path'
import type { APIRequestContext } from '@playwright/test'

const PUBLIC_DIR = 'public'

/** Attributes that carry a same-site URL in the built HTML. */
const URL_ATTRIBUTE = /\s(?:src|href|srcset)="([^"]+)"/g

/** Site-relative URLs that the HTML of `paths` links to, in page order. */
export async function linkedUrls(
  request: APIRequestContext,
  paths: string[]
): Promise<string[]> {
  const urls: string[] = []
  for (const path of paths) {
    const html = await (await request.get(path)).text()
    for (const [, value] of html.matchAll(URL_ATTRIBUTE)) {
      // A srcset lists "url width" pairs. Entities first: `&#38;` holds a `#`.
      for (const candidate of value.replaceAll('&amp;', '&').split(',')) {
        const url = candidate.trim().split(/\s+/)[0]
        if (url.startsWith('/') && !url.startsWith('//')) urls.push(url)
      }
    }
  }
  return urls
}

/**
 * The site path of one file that `public/` holds under `prefix`, such as
 * `/documents/`. Netlify serves `public/` as is, so the file is on every
 * deploy. Null when the folder is empty or missing.
 */
export function publicFileUnder(prefix: string): string | null {
  const folder = path.join(PUBLIC_DIR, prefix)
  try {
    const file = readdirSync(folder, {
      recursive: true,
      withFileTypes: true
    }).find((entry) => entry.isFile())
    if (!file) return null
    const relative = path.relative(
      PUBLIC_DIR,
      path.join(file.parentPath, file.name)
    )
    return `/${relative.split(path.sep).map(encodeURIComponent).join('/')}`
  } catch {
    return null
  }
}
