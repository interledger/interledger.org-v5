import { existsSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import matter from 'gray-matter'
import { describe, expect, it } from 'vitest'
import {
  findTranslationMismatches,
  type TranslationFile
} from './schemas/translationSlugs'

// Every translation shares its English original's pathSlug and filename
// (ADR-004, INTORG-1394). Strapi keeps them equal on save; this catches a
// file edited in the repo, which never passes through Strapi.

const CONTENT_DIR = path.resolve(__dirname, 'content')
const TRANSLATION_FOLDER = 'es'
// The blog names files `<date>-<slug>.mdx`, and each language keeps its own
// date (INTORG-1392).
const DATED_COLLECTIONS = new Set(['foundation-blog-posts'])
// pathSlug is relative to `section` here: `sectionScopedIdentity` in the sync.
const SECTION_SCOPED_COLLECTIONS = new Set(['faqs', 'profiles', 'reports'])

function optionalString(value: unknown): string | undefined {
  return typeof value === 'string' ? value : undefined
}

function readCollection(collection: string): TranslationFile[] {
  const dir = path.join(CONTENT_DIR, collection)
  return readdirSync(dir, { recursive: true, encoding: 'utf8' })
    .filter((file) => file.endsWith('.mdx') || file.endsWith('.md'))
    .map((file) => {
      const { data } = matter(readFileSync(path.join(dir, file), 'utf8'))
      // readdirSync gives `es\about-us.mdx` on Windows.
      const posixPath = file.split(path.sep).join('/')
      const inFolder = posixPath.startsWith(`${TRANSLATION_FOLDER}/`)
      return {
        path: posixPath,
        locale:
          optionalString(data.locale) ?? (inFolder ? TRANSLATION_FOLDER : 'en'),
        pathSlug: optionalString(data.pathSlug) ?? '',
        localizes: optionalString(data.localizes),
        section: optionalString(data.section)
      }
    })
}

const TRANSLATED_COLLECTIONS = readdirSync(CONTENT_DIR).filter((collection) =>
  existsSync(path.join(CONTENT_DIR, collection, TRANSLATION_FOLDER))
)

describe('translated content', () => {
  it('finds collections with translations', () => {
    expect(TRANSLATED_COLLECTIONS).toEqual(
      expect.arrayContaining(['foundation-pages', 'foundation-blog-posts'])
    )
  })

  it.each(TRANSLATED_COLLECTIONS)(
    '%s: every translation matches its English original',
    (collection) => {
      const files = readCollection(collection)
      expect(files.some((file) => file.locale !== 'en')).toBe(true)

      const mismatches = findTranslationMismatches(files, {
        datedFilenames: DATED_COLLECTIONS.has(collection),
        sectionScoped: SECTION_SCOPED_COLLECTIONS.has(collection)
      }).map(({ path: file, message }) => `${collection}/${file} ${message}`)
      expect(mismatches).toEqual([])
    }
  )
})
