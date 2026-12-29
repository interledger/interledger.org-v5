import type { APIRequestContext } from '@playwright/test'
import type { GranteeSearchEntry } from '@/utils/main/granteeDirectory'
import type { Locale } from './siteData'
import { localizedPath } from './urls'

/** The fields of `grantee-search-index.json` that the tests use. */
export type GranteeIndexEntry = Pick<
  GranteeSearchEntry,
  'name' | 'projects' | 'searchText'
>

/** Path of the grantee search index for `locale`. */
export function granteeIndexPath(locale: Locale): string {
  return localizedPath('/grantee-search-index.json', locale)
}

/**
 * Grantees in the deployed search index for `locale`. The index is built from
 * the same data as the directory, so a test can pick a real grantee without
 * naming one.
 */
export async function fetchGranteeIndex(
  request: APIRequestContext,
  locale: Locale
): Promise<GranteeIndexEntry[]> {
  const response = await request.get(granteeIndexPath(locale))
  if (!response.ok()) {
    throw new Error(`${granteeIndexPath(locale)} returned ${response.status()}`)
  }
  return response.json()
}
