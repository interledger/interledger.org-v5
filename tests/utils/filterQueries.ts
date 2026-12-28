/**
 * Queries that match an entry inside a filter and another entry outside it,
 * so a test can show that the filter removes the outside entry. The site's
 * own matchers decide what matches, so the tests and the page cannot disagree.
 */
import { matchesBlogSearch } from '../../src/utils/main/blogSearchFilters'
import { matchesGranteeFilters } from '../../src/utils/main/granteeFilters'
import type { BlogIndexEntry } from './blogIndex'
import type { GranteeIndexEntry } from './granteeIndex'

/** Shorter words match too much of the index to tell entries apart. */
const MIN_QUERY_LENGTH = 5

/** A query, an entry inside the filter and an entry outside it. */
export interface FilterCase<T> {
  query: string
  inside: T
  outside: T
}

/** Words of a folded search text that can serve as a query. */
function candidateQueries(searchText: string): string[] {
  const words = searchText.split(/[^\p{L}\p{N}]+/u)
  return [...new Set(words.filter((word) => word.length >= MIN_QUERY_LENGTH))]
}

/**
 * The first query from `inside`'s own text that also matches an entry that
 * the filter removes, or null when no such pair exists.
 */
function findCase<T extends { searchText: string }>(
  entries: T[],
  inside: T,
  keptByFilter: (entry: T, query: string) => boolean,
  matchesQuery: (entry: T, query: string) => boolean
): FilterCase<T> | null {
  for (const query of candidateQueries(inside.searchText)) {
    if (!keptByFilter(inside, query)) continue
    const outside = entries.find(
      (entry) => matchesQuery(entry, query) && !keptByFilter(entry, query)
    )
    if (outside) return { query, inside, outside }
  }
  return null
}

/** A blog case for `category`, in the English listing. */
export function findBlogCategoryCase(
  posts: BlogIndexEntry[]
): (FilterCase<BlogIndexEntry> & { category: string }) | null {
  const lang = 'en'
  const english = posts.filter((post) => post.locale === lang)
  for (const inside of english) {
    for (const category of inside.categories) {
      const found = findCase(
        english,
        inside,
        (post, q) => matchesBlogSearch(post, { q, lang, category }),
        (post, q) => matchesBlogSearch(post, { q, lang })
      )
      if (found) return { ...found, category }
    }
  }
  return null
}

/** A grantee case for a project year. */
export function findGranteeYearCase(
  grantees: GranteeIndexEntry[]
): (FilterCase<GranteeIndexEntry> & { year: string }) | null {
  for (const inside of grantees) {
    for (const year of new Set(inside.projects.map((p) => p.year))) {
      if (!year) continue
      const found = findCase(
        grantees,
        inside,
        (grantee, q) => matchesGranteeFilters(grantee, { q, year, tag: '' }),
        (grantee, q) => matchesGranteeFilters(grantee, { q, year: '', tag: '' })
      )
      if (found) return { ...found, year }
    }
  }
  return null
}
