import { describe, it, expect } from 'vitest'
import { z } from 'zod'
import {
  validateFrontmatter,
  validateMdxFiles,
  validateTranslations,
  ValidationError
} from './validateFrontmatter'
import type { ContentTypeConfig } from './config'
import { createMdxFile } from './test-utils'

const pageSchema = z.object({
  title: z.string().min(1, 'title is required'),
  pathSlug: z.string().min(1, 'slug is required'),
  description: z.string().optional(),
  heroTitle: z.string().optional(),
  heroDescription: z.string().optional(),
  heroImage: z.string().optional(),
  sections: z.array(z.any()).optional(),
  localizes: z.string().optional(),
  locale: z.string().optional()
})

const foundationConfig: ContentTypeConfig = {
  dir: '',
  apiId: 'foundation-pages',
  schema: pageSchema,
  buildPayload: async () => ({})
}

const summitConfig: ContentTypeConfig = {
  dir: '',
  apiId: 'summit-pages',
  schema: pageSchema,
  buildPayload: async () => ({})
}

// Validates MDX frontmatter against Zod schemas before syncing to Strapi.
// Invalid files are skipped during sync to avoid corrupting CMS data.
describe('validateFrontmatter', () => {
  it('returns the validated MDX file for valid foundation-pages frontmatter', () => {
    const mdx = createMdxFile({
      filepath: '/content/about.mdx',
      pathSlug: 'about-us',
      frontmatter: { title: 'About Us' }
    })

    const result = validateFrontmatter(foundationConfig, mdx)

    expect(result).toBe(mdx)
  })

  it('returns the validated MDX file for valid summit-pages frontmatter', () => {
    const mdx = createMdxFile({
      filepath: '/content/schedule.mdx',
      pathSlug: 'schedule',
      frontmatter: { title: 'Schedule' }
    })

    const result = validateFrontmatter(summitConfig, mdx)

    expect(result).toBe(mdx)
  })

  it('returns ValidationError with filepath when title is missing', () => {
    const mdx = createMdxFile({
      filepath: '/content/invalid.mdx',
      pathSlug: 'invalid'
    })

    const result = validateFrontmatter(foundationConfig, mdx)

    expect(result).toBeInstanceOf(ValidationError)
    expect((result as ValidationError).filepath).toBe('/content/invalid.mdx')
  })

  it('returns ValidationError with slug from mdx file', () => {
    const mdx = createMdxFile({ pathSlug: 'test-slug' })

    const result = validateFrontmatter(foundationConfig, mdx)

    expect(result).toBeInstanceOf(ValidationError)
    expect((result as ValidationError).pathSlug).toBe('test-slug')
  })

  it('returns ValidationError with locale from mdx file', () => {
    const mdx = createMdxFile({ locale: 'es' })

    const result = validateFrontmatter(foundationConfig, mdx)

    expect(result).toBeInstanceOf(ValidationError)
    expect((result as ValidationError).locale).toBe('es')
  })

  it('returns ValidationError with validation messages', () => {
    const mdx = createMdxFile({})

    const result = validateFrontmatter(foundationConfig, mdx)

    expect(result).toBeInstanceOf(ValidationError)
    const err = result as ValidationError
    expect(err.errors.length).toBeGreaterThan(0)
    expect(err.errors.some((e) => e.toLowerCase().includes('title'))).toBe(true)
  })

  // Empty string is not the same as missing — Zod's min(1) catches both
  it('returns ValidationError when title is empty string', () => {
    const mdx = createMdxFile({ frontmatter: { title: '' } })

    const result = validateFrontmatter(foundationConfig, mdx)

    expect(result).toBeInstanceOf(ValidationError)
    expect(
      (result as ValidationError).errors.some((e) =>
        e.toLowerCase().includes('title')
      )
    ).toBe(true)
  })

  // Slug comes from MDX file metadata, not frontmatter, but we still validate it
  it('returns ValidationError when slug is empty in mdx file', () => {
    const mdx = createMdxFile({
      pathSlug: '',
      frontmatter: { title: 'Valid Title' }
    })

    const result = validateFrontmatter(foundationConfig, mdx)

    expect(result).toBeInstanceOf(ValidationError)
    expect(
      (result as ValidationError).errors.some((e) =>
        e.toLowerCase().includes('slug')
      )
    ).toBe(true)
  })
})

// Batch validation helper that partitions files into valid/invalid arrays.
// Used at sync start to filter out bad files before processing.
describe('validateMdxFiles', () => {
  it('partitions files into valid and invalid arrays', () => {
    const files = [
      createMdxFile({
        filepath: '/content/good.mdx',
        pathSlug: 'good',
        frontmatter: { title: 'Good' }
      }),
      createMdxFile({
        filepath: '/content/bad.mdx',
        pathSlug: 'bad'
      })
    ]

    const { valid, invalid } = validateMdxFiles(foundationConfig, files)

    expect(valid).toHaveLength(1)
    expect(invalid).toHaveLength(1)
  })

  it('places valid files in valid array', () => {
    const files = [
      createMdxFile({
        filepath: '/content/page1.mdx',
        pathSlug: 'page1',
        frontmatter: { title: 'Page 1' }
      }),
      createMdxFile({
        filepath: '/content/page2.mdx',
        pathSlug: 'page2',
        frontmatter: { title: 'Page 2' }
      })
    ]

    const { valid, invalid } = validateMdxFiles(foundationConfig, files)

    expect(valid).toHaveLength(2)
    expect(valid[0].pathSlug).toBe('page1')
    expect(valid[1].pathSlug).toBe('page2')
    expect(invalid).toHaveLength(0)
  })

  it('places invalid files in invalid array with error details', () => {
    const files = [
      createMdxFile({
        filepath: '/content/missing-title.mdx',
        pathSlug: 'missing-title'
      })
    ]

    const { valid, invalid } = validateMdxFiles(foundationConfig, files)

    expect(valid).toHaveLength(0)
    expect(invalid).toHaveLength(1)
    expect(invalid[0]).toBeInstanceOf(ValidationError)
    expect(invalid[0].pathSlug).toBe('missing-title')
    expect(invalid[0].errors.length).toBeGreaterThan(0)
  })

  it('returns empty arrays for empty input', () => {
    const { valid, invalid } = validateMdxFiles(foundationConfig, [])

    expect(valid).toHaveLength(0)
    expect(invalid).toHaveLength(0)
  })

  // Validation is per-file, not per-locale — a Spanish file can fail
  // while English and German files pass
  it('handles mixed valid and invalid files across locales', () => {
    const files = [
      createMdxFile({
        filepath: '/content/en/page.mdx',
        pathSlug: 'page',
        frontmatter: { title: 'English Page' }
      }),
      createMdxFile({
        filepath: '/content/foundation-pages/es/page.mdx',
        pathSlug: 'pagina',
        locale: 'es'
      }),
      createMdxFile({
        filepath: '/content/de/page.mdx',
        pathSlug: 'seite',
        locale: 'de',
        frontmatter: { title: 'Deutsche Seite' }
      })
    ]

    const { valid, invalid } = validateMdxFiles(foundationConfig, files)

    expect(valid).toHaveLength(2)
    expect(invalid).toHaveLength(1)
    expect(invalid[0].locale).toBe('es')
  })
})

describe('validateTranslations', () => {
  const pages = { dir: '/content', apiId: 'pages' } as ContentTypeConfig
  const english = (file: string, pathSlug: string) =>
    createMdxFile({ file, filepath: `/content/${file}`, pathSlug })
  const spanish = (file: string, pathSlug: string, localizes: string) =>
    createMdxFile({
      file,
      filepath: `/content/${file}`,
      pathSlug,
      locale: 'es',
      isLocalization: true,
      localizes
    })

  it('accepts translations that match their originals', () => {
    expect(
      validateTranslations(pages, [
        english('about-us.mdx', 'about-us'),
        spanish('es/about-us.mdx', 'about-us', '/about-us/')
      ])
    ).toEqual([])
  })

  it('refuses a translation with its own slug, naming the file', () => {
    const [error] = validateTranslations(pages, [
      english('about-us.mdx', 'about-us'),
      spanish('es/about-us.mdx', 'sobre-nosotros', '/about-us/')
    ])

    expect(error).toBeInstanceOf(ValidationError)
    expect(error).toMatchObject({
      filepath: '/content/es/about-us.mdx',
      locale: 'es',
      pathSlug: 'sobre-nosotros'
    })
    expect(error.errors[0]).toMatch(/^pathSlug \/sobre-nosotros\/ differs/)
  })

  it('lets a blog translation keep its own date', () => {
    const blog = { ...pages, datedFilenames: true }
    const files = [
      english('2025-01-01-post.mdx', 'post'),
      spanish('es/2025-01-02-post.mdx', 'post', '/post/')
    ]

    expect(validateTranslations(blog, files)).toEqual([])
    expect(validateTranslations(pages, files)).toHaveLength(1)
  })
})
