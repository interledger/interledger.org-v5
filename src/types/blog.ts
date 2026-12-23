import type { Locale } from '@/utils/main/locales'

export interface BlogThumbnail {
  src: string
  alt: string
  /** Base64 LQIP blur placeholder for `src`, when its source field has one. */
  blur?: string
}

/**
 * A thumbnail as shipped in the blog search catalog. Client-rendered rows get
 * a precomputed `srcset` because they cannot go through `OptimizedImage`'s
 * build-time `<picture>`; it is absent when the source has no variants (an SVG,
 * or a file missing from this deploy's catalog).
 */
export interface BlogSearchThumbnail extends BlogThumbnail {
  srcset?: string
}

/**
 * A post's first author as shipped in the blog search catalog, already in the
 * shape BlogCardByline renders: `href` is null when the bio has no link or one
 * with a rejected scheme, `avatarSrc` is null when the bio has no image (the
 * row then shows the fallback icon).
 */
export interface BlogSearchAuthor {
  name: string
  href: string | null
  avatarSrc: string | null
}

/**
 * A single post's fields as shipped in the client-side search catalog (see
 * `blog-search-index.json.ts` and `src/scripts/blog-search.ts`). Trimmed to
 * what a slim search-result row needs — no raw MDX body.
 */
export interface BlogSearchEntry {
  id: string
  title: string
  descriptionSnippet: string
  categories: string[]
  date: string
  postPath: string
  thumbnail: BlogSearchThumbnail | null
  author: BlogSearchAuthor | null
  readingTime: number
  locale: Locale
  searchText: string
}
