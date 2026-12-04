import { errors } from '@strapi/utils'
import { describe, expect, it, vi } from 'vitest'
import {
  createPathSlugLocaleSync,
  isEnglishFollowUpPending,
  isLocaleSlugFollowUp,
  planLocaleSlugs,
  type LocaleSlug,
  type PathSlugLocaleSyncDeps
} from './pathSlugLocaleSync'

const PAGE = 'api::foundation-page.foundation-page'
const DOCUMENT_ID = 'doc-1'

const both = (en: string | null, es: string | null): LocaleSlug[] => [
  { locale: 'en', pathSlug: en },
  { locale: 'es', pathSlug: es }
]

describe('planLocaleSlugs', () => {
  it('leaves a document with one locale alone', () => {
    expect(
      planLocaleSlugs([{ locale: 'en', pathSlug: '/a/' }], 'en', '/b/')
    ).toBeUndefined()
  })

  it('moves Spanish when English is renamed', () => {
    expect(planLocaleSlugs(both('/a/', '/a/'), 'en', '/b/')).toEqual({
      others: ['es'],
      slug: '/b/'
    })
  })

  it('moves English when Spanish is renamed', () => {
    expect(planLocaleSlugs(both('/a/', '/a/'), 'es', '/b/')).toEqual({
      others: ['en'],
      slug: '/b/'
    })
  })

  it('does nothing when every locale already holds the slug', () => {
    expect(planLocaleSlugs(both('/a/', '/a/'), 'es', '/a/')).toBeUndefined()
  })

  // Rows stored before INTORG-1254 can hold `a` for `/a/`: the same slug.
  it('reads a slug the same in any stored form', () => {
    expect(planLocaleSlugs(both('a', '/a/'), 'es', '/a/')).toBeUndefined()
  })

  it('leaves the slug alone on a save that does not send it', () => {
    expect(planLocaleSlugs(both('/a/', '/b/'), 'es', undefined)).toBeUndefined()
  })

  describe('a new locale', () => {
    it('starts on the English slug whatever the editor typed', () => {
      expect(
        planLocaleSlugs([{ locale: 'en', pathSlug: '/a/' }], 'es', '/b/')
      ).toEqual({ ownSlug: '/a/', others: [], slug: '/a/' })
    })

    it('starts on the English slug when the editor typed none', () => {
      expect(
        planLocaleSlugs([{ locale: 'en', pathSlug: '/a/' }], 'es', undefined)
      ).toEqual({ ownSlug: '/a/', others: [], slug: '/a/' })
    })

    it('does nothing when the editor typed the English slug', () => {
      expect(
        planLocaleSlugs([{ locale: 'en', pathSlug: '/a/' }], 'es', '/a/')
      ).toBeUndefined()
    })

    it('starts on the Spanish slug for an English locale added later', () => {
      expect(
        planLocaleSlugs([{ locale: 'es', pathSlug: '/a/' }], 'en', '/b/')
      ).toEqual({ ownSlug: '/a/', others: [], slug: '/a/' })
    })

    it('keeps what the editor typed when the document has no slug', () => {
      expect(
        planLocaleSlugs([{ locale: 'en', pathSlug: null }], 'es', '/b/')
      ).toBeUndefined()
    })
  })

  describe('a translation that drifted', () => {
    it('goes back to the English slug on a save without a rename', () => {
      expect(planLocaleSlugs(both('/a/', '/old/'), 'es', '/old/')).toEqual({
        ownSlug: '/a/',
        others: [],
        slug: '/a/'
      })
    })

    it('is pulled along by an English save', () => {
      expect(planLocaleSlugs(both('/a/', '/old/'), 'en', '/a/')).toEqual({
        others: ['es'],
        slug: '/a/'
      })
    })

    it('moves English too when the editor renames it', () => {
      expect(planLocaleSlugs(both('/a/', '/old/'), 'es', '/new/')).toEqual({
        others: ['en'],
        slug: '/new/'
      })
    })
  })
})

interface Harness {
  deps: PathSlugLocaleSyncDeps
  order: string[]
  middleware: ReturnType<typeof createPathSlugLocaleSync>
}

function harness(rows: LocaleSlug[]): Harness {
  const order: string[] = []
  const deps: PathSlugLocaleSyncDeps = {
    uids: [PAGE],
    sharedFields: () => ['section'],
    readLocaleSlugs: vi.fn(async () => rows),
    validateInLocale: vi.fn(async () => undefined),
    updateLocaleSlug: vi.fn(async (write) => {
      order.push(`update ${write.locale} ${String(write.data.pathSlug)}`)
    }),
    transaction: vi.fn(async (run) => {
      order.push('begin')
      const result = await run()
      order.push('commit')
      return result
    })
  }
  return { deps, order, middleware: createPathSlugLocaleSync(deps) }
}

function updateContext(locale: string, data?: Record<string, unknown>) {
  return {
    uid: PAGE,
    action: 'update',
    params: { documentId: DOCUMENT_ID, locale, data }
  }
}

describe('createPathSlugLocaleSync', () => {
  it('saves the other locale after this save, in one transaction', async () => {
    const { middleware, order, deps } = harness(both('/a/', '/a/'))
    const next = vi.fn(async () => {
      order.push('save es')
      return { id: 1 }
    })

    const result = await middleware(
      updateContext('es', { pathSlug: '/b/' }),
      next
    )

    expect(result).toEqual({ id: 1 })
    expect(order).toEqual(['begin', 'save es', 'update en /b/', 'commit'])
    expect(deps.updateLocaleSlug).toHaveBeenCalledWith({
      uid: PAGE,
      documentId: DOCUMENT_ID,
      locale: 'en',
      data: { pathSlug: '/b/' }
    })
  })

  // Strapi's i18n copies a shared field from whichever locale it reads
  // first: a follow-up without the new section would copy the old one back.
  it('carries the shared fields this save sends to the other locale', async () => {
    const { middleware, deps } = harness(both('/a/', '/a/'))
    const data = { pathSlug: '/b/', section: 'summit', title: 'Hola' }

    await middleware(updateContext('es', data), vi.fn())

    const followUp = { pathSlug: '/b/', section: 'summit' }
    expect(deps.validateInLocale).toHaveBeenCalledWith(
      expect.objectContaining({ locale: 'en', data: followUp })
    )
    expect(deps.updateLocaleSlug).toHaveBeenCalledWith(
      expect.objectContaining({ locale: 'en', data: followUp })
    )
  })

  it('refuses a slug taken in the other locale before anything is saved', async () => {
    const { middleware, deps } = harness(both('/a/', '/a/'))
    vi.mocked(deps.validateInLocale).mockResolvedValue(
      new errors.ValidationError(
        'Path Slug "/b/" is already used by another entry.'
      )
    )
    const next = vi.fn()

    const refusal = middleware(updateContext('es', { pathSlug: '/b/' }), next)

    await expect(refusal).rejects.toMatchObject({
      name: 'ValidationError',
      message:
        'Path Slug "/b/" is already used by another entry. The English version shares this path slug, so it can\'t be used there either.',
      details: {
        errors: [expect.objectContaining({ path: ['pathSlug'] })]
      }
    })
    expect(next).not.toHaveBeenCalled()
    expect(deps.updateLocaleSlug).not.toHaveBeenCalled()
  })

  it('leaves the other locale alone when this save fails', async () => {
    const { middleware, deps } = harness(both('/a/', '/a/'))
    const next = vi.fn(async () => {
      throw new errors.ValidationError('Title is required.')
    })

    await expect(
      middleware(updateContext('es', { pathSlug: '/b/' }), next)
    ).rejects.toThrow('Title is required.')
    expect(deps.updateLocaleSlug).not.toHaveBeenCalled()
  })

  it('gives a new locale the English slug before the save', async () => {
    const { middleware, deps } = harness([{ locale: 'en', pathSlug: '/a/' }])
    const data: Record<string, unknown> = { title: 'Hola' }
    const next = vi.fn(async () => ({ ...data }))

    const saved = await middleware(updateContext('es', data), next)

    expect(saved).toEqual({ title: 'Hola', pathSlug: '/a/' })
    expect(deps.transaction).not.toHaveBeenCalled()
  })

  it('defaults the locale to English', async () => {
    const { middleware, deps } = harness(both('/a/', '/a/'))

    await middleware(
      {
        uid: PAGE,
        action: 'update',
        params: { documentId: DOCUMENT_ID, data: { pathSlug: '/b/' } }
      },
      vi.fn()
    )

    expect(deps.updateLocaleSlug).toHaveBeenCalledWith(
      expect.objectContaining({ locale: 'es' })
    )
  })

  it.each([
    [
      'another action',
      { ...updateContext('es', { pathSlug: '/b/' }), action: 'create' }
    ],
    [
      'another content type',
      {
        ...updateContext('es', { pathSlug: '/b/' }),
        uid: 'api::redirect.redirect'
      }
    ],
    [
      'no document',
      { uid: PAGE, action: 'update', params: { data: { pathSlug: '/b/' } } }
    ],
    ['no data', updateContext('es')]
  ])('passes %s straight through', async (_case, ctx) => {
    const { middleware, deps } = harness(both('/a/', '/a/'))
    const next = vi.fn(async () => 'saved')

    expect(await middleware(ctx, next)).toBe('saved')
    expect(deps.readLocaleSlugs).not.toHaveBeenCalled()
  })

  it('saves without a transaction when no other locale moves', async () => {
    const { middleware, deps } = harness(both('/a/', '/a/'))
    const next = vi.fn(async () => 'saved')

    expect(
      await middleware(updateContext('es', { pathSlug: '/a/' }), next)
    ).toBe('saved')
    expect(deps.transaction).not.toHaveBeenCalled()
  })
})

describe('isLocaleSlugFollowUp', () => {
  it('is false outside a rename', () => {
    expect(isLocaleSlugFollowUp()).toBe(false)
  })

  // Checks of the whole entry skip only the other locale's slug-only save.
  it('is true only while the other locale is saved', async () => {
    const { middleware, deps } = harness(both('/a/', '/a/'))
    const seen: Record<string, boolean> = {}
    vi.mocked(deps.updateLocaleSlug).mockImplementation(async () => {
      seen.followUp = isLocaleSlugFollowUp()
    })

    await middleware(
      updateContext('es', { pathSlug: '/b/' }),
      vi.fn(async () => {
        seen.save = isLocaleSlugFollowUp()
      })
    )

    expect(seen).toEqual({ save: false, followUp: true })
    expect(isLocaleSlugFollowUp()).toBe(false)
  })
})

describe('isEnglishFollowUpPending', () => {
  async function observe(locale: string) {
    const { middleware, deps } = harness(both('/a/', '/a/'))
    const seen: Record<string, boolean> = {}
    vi.mocked(deps.updateLocaleSlug).mockImplementation(async () => {
      seen.followUp = isEnglishFollowUpPending()
    })
    await middleware(
      updateContext(locale, { pathSlug: '/b/' }),
      vi.fn(async () => {
        seen.save = isEnglishFollowUpPending()
      })
    )
    return seen
  }

  // The English follow-up writes every locale's files; a Spanish save
  // exporting first would write them under the old English slug.
  it('is true only during a Spanish rename English will follow', async () => {
    expect(await observe('es')).toEqual({ save: true, followUp: false })
    expect(isEnglishFollowUpPending()).toBe(false)
  })

  it('is false during an English rename', async () => {
    expect(await observe('en')).toEqual({ save: false, followUp: false })
  })
})
