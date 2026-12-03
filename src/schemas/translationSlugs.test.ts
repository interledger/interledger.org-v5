import { describe, expect, it } from 'vitest'
import {
  findTranslationMismatches,
  type TranslationFile
} from './translationSlugs'

const en = (path: string, pathSlug: string, section?: string) => ({
  path,
  locale: 'en',
  pathSlug,
  section
})

const es = (
  path: string,
  pathSlug: string,
  localizes: string | null,
  section?: string
): TranslationFile => ({ path, locale: 'es', pathSlug, localizes, section })

describe('findTranslationMismatches', () => {
  it('accepts a translation that matches its original', () => {
    expect(
      findTranslationMismatches([
        en('about-us.mdx', '/about-us/'),
        es('es/about-us.mdx', '/about-us/', '/about-us/')
      ])
    ).toEqual([])
  })

  it('compares slugs in any stored form', () => {
    expect(
      findTranslationMismatches([
        en('tech/overview.mdx', '/tech/overview/'),
        es('es/tech/overview.mdx', 'tech/overview', '/tech/overview')
      ])
    ).toEqual([])
  })

  it('reports a translated slug', () => {
    expect(
      findTranslationMismatches([
        en('about-us.mdx', '/about-us/'),
        es('es/about-us.mdx', '/sobre-nosotros/', '/about-us/')
      ])
    ).toEqual([
      {
        path: 'es/about-us.mdx',
        kind: 'slug-differs',
        message:
          "pathSlug /sobre-nosotros/ differs from /about-us/ in about-us.mdx. A translation uses its English original's pathSlug: the /es/ prefix is added automatically."
      }
    ])
  })

  // The case INTORG-1394 opened on: an English rename the translation missed.
  it('reports a translation left on the old slug', () => {
    const [mismatch] = findTranslationMismatches([
      en('new.mdx', '/new/'),
      es('es/new.mdx', '/old/', '/new/')
    ])
    expect(mismatch.kind).toBe('slug-differs')
  })

  it('reports a translation named apart from its original', () => {
    expect(
      findTranslationMismatches([
        en('about-us.mdx', '/about-us/'),
        es('es/sobre-nosotros.mdx', '/about-us/', '/about-us/')
      ])
    ).toEqual([
      {
        path: 'es/sobre-nosotros.mdx',
        kind: 'filename-differs',
        message:
          "is named sobre-nosotros.mdx, but its English original is about-us.mdx. A translation takes its original's filename."
      }
    ])
  })

  it('reports a localizes that names no English file', () => {
    expect(
      findTranslationMismatches([es('es/gone.mdx', '/gone/', '/gone/')])
    ).toEqual([
      {
        path: 'es/gone.mdx',
        kind: 'missing-original',
        message:
          'localizes /gone/, but no English file has that pathSlug. Restore the English file, or delete this translation with it.'
      }
    ])
  })

  // What an English delete in Strapi leaves behind, on purpose.
  it.each([null, undefined, ''])(
    'skips a translation with no original (localizes %j)',
    (localizes) => {
      expect(
        findTranslationMismatches([
          es('es/orphan.mdx', '/orphan/', localizes as string | null)
        ])
      ).toEqual([])
    }
  )

  it('accepts an empty collection', () => {
    expect(findTranslationMismatches([])).toEqual([])
  })

  describe('section-relative slugs', () => {
    const rules = { sectionScoped: true }

    it('pairs a translation with the original in its own section', () => {
      expect(
        findTranslationMismatches(
          [
            en('faq.mdx', '/faq/', 'foundation'),
            en('summit-faq.mdx', '/faq/', 'summit'),
            es('es/summit-faq.mdx', '/faq/', '/faq/', 'summit')
          ],
          rules
        )
      ).toEqual([])
    })

    it('names the section when no original is in it', () => {
      const [mismatch] = findTranslationMismatches(
        [
          en('faq.mdx', '/faq/', 'foundation'),
          es('es/summit-faq.mdx', '/faq/', '/faq/', 'summit')
        ],
        rules
      )
      expect(mismatch.message).toBe(
        'localizes /faq/, but no English file in section summit has that pathSlug. Restore the English file, or delete this translation with it.'
      )
    })
  })

  // Like the sync, a collection whose slugs aren't section-relative ignores
  // a stray `section` on one side.
  it('ignores section outside a section-scoped collection', () => {
    expect(
      findTranslationMismatches([
        en('page.mdx', '/page/', 'summit'),
        es('es/page.mdx', '/page/', '/page/')
      ])
    ).toEqual([])
  })

  describe('dated filenames', () => {
    const rules = { datedFilenames: true }

    // Each language keeps its own date (INTORG-1392).
    it('accepts a translation dated differently', () => {
      expect(
        findTranslationMismatches(
          [
            en('2025-01-01-my-post.mdx', '/my-post/'),
            es('es/2025-01-02-my-post.mdx', '/my-post/', '/my-post/')
          ],
          rules
        )
      ).toEqual([])
    })

    it('reports a translation whose name differs after the date', () => {
      const [mismatch] = findTranslationMismatches(
        [
          en('2025-01-01-my-post.mdx', '/my-post/'),
          es('es/2025-01-01-mi-post.mdx', '/my-post/', '/my-post/')
        ],
        rules
      )
      expect(mismatch.kind).toBe('filename-differs')
    })

    it('keeps the date in a collection without dated names', () => {
      const [mismatch] = findTranslationMismatches([
        en('2025-01-01-page.mdx', '/page/'),
        es('es/2025-01-02-page.mdx', '/page/', '/page/')
      ])
      expect(mismatch.kind).toBe('filename-differs')
    })
  })
})
