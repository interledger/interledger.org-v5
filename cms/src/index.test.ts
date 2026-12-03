import fs from 'fs'
import os from 'os'
import path from 'path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { errors } from '@strapi/utils'
import { runAsLocaleSlugFollowUp } from './utils/pathSlugLocaleSync'
import {
  assertUploadWithinLimit,
  buildLayoutConfiguration,
  createCheckFileSize,
  guardBatchUploadDeletes,
  overrideUploadProvider,
  PATH_SLUG_UIDS,
  registerDocumentValidation,
  registerPathSlugValidation,
  registerPathSlugLocaleSync,
  registerGrantSlugSiblingValidation,
  sharedScalarFields
} from './index'

describe('buildLayoutConfiguration', () => {
  const edit = [[{ name: 'heading', size: 12 }]]

  it('creates a complete configuration for a new model', () => {
    expect(buildLayoutConfiguration(undefined, edit)).toEqual({
      settings: {},
      metadatas: {},
      layouts: { edit }
    })
  })

  it('preserves existing settings, metadata, list layout, and options', () => {
    const current = {
      settings: { bulkable: true },
      metadatas: { heading: { edit: { label: 'Heading' } } },
      layouts: { list: ['heading'], edit: [] },
      options: { draftAndPublish: false }
    }

    expect(buildLayoutConfiguration(current, edit)).toEqual({
      ...current,
      layouts: { list: ['heading'], edit }
    })
  })

  it('overrides selected settings while preserving the rest', () => {
    const current = {
      settings: { bulkable: true, mainField: 'documentId' }
    }

    expect(
      buildLayoutConfiguration(current, edit, { mainField: 'time' }).settings
    ).toEqual({
      bulkable: true,
      mainField: 'time'
    })
  })
})

function getRegisteredMiddleware(
  uid: string,
  validate: (
    body: Record<string, unknown>
  ) => errors.ValidationError | undefined
) {
  const use = vi.fn()
  registerDocumentValidation({ documents: { use } }, uid, validate)
  return use.mock.calls[0][0] as (
    ctx: {
      uid: string
      action: string
      params: { data?: Record<string, unknown> }
    },
    next: () => Promise<void>
  ) => Promise<void>
}

describe('registerDocumentValidation', () => {
  const UID = 'api::grant-page.grant-page'

  it('rejects a matching document write by throwing the ValidationError, before calling next', async () => {
    const validate = vi.fn(() => new errors.ValidationError('bad primaryCta'))
    const middleware = getRegisteredMiddleware(UID, validate)
    const next = vi.fn()
    const ctx = {
      uid: UID,
      action: 'update',
      params: { data: { primaryCta: { text: '' } } }
    }

    await expect(middleware(ctx, next)).rejects.toThrow('bad primaryCta')

    expect(next).not.toHaveBeenCalled()
    expect(validate).toHaveBeenCalledWith({ primaryCta: { text: '' } })
  })

  it('throws with details.errors[].path intact so the admin can highlight the specific field', async () => {
    const validate = vi.fn(
      () =>
        new errors.ValidationError('Primary Call to Action: Text is required', {
          errors: [
            {
              path: ['primaryCta', 'text'],
              message: 'Primary Call to Action: Text is required',
              name: 'ValidationError'
            }
          ]
        })
    )
    const middleware = getRegisteredMiddleware(UID, validate)
    const next = vi.fn()
    const ctx = {
      uid: UID,
      action: 'create',
      params: { data: { primaryCta: { text: '' } } }
    }

    let thrown: errors.ValidationError | undefined
    try {
      await middleware(ctx, next)
    } catch (err) {
      thrown = err as errors.ValidationError
    }

    expect(thrown?.details.errors).toEqual([
      {
        path: ['primaryCta', 'text'],
        message: 'Primary Call to Action: Text is required',
        name: 'ValidationError'
      }
    ])
  })

  it('calls next without throwing when validate passes', async () => {
    const validate = vi.fn(() => undefined)
    const middleware = getRegisteredMiddleware(UID, validate)
    const next = vi.fn()
    const ctx = {
      uid: UID,
      action: 'update',
      params: {
        data: { primaryCta: { text: 'Apply now', link: 'https://x.com' } }
      }
    }

    await middleware(ctx, next)

    expect(next).toHaveBeenCalledTimes(1)
  })

  it('skips validation when ctx.uid does not match', async () => {
    const validate = vi.fn(() => new errors.ValidationError('should not run'))
    const middleware = getRegisteredMiddleware(UID, validate)
    const next = vi.fn()
    const ctx = {
      uid: 'api::foundation-page.foundation-page',
      action: 'update',
      params: { data: {} }
    }

    await middleware(ctx, next)

    expect(validate).not.toHaveBeenCalled()
    expect(next).toHaveBeenCalledTimes(1)
  })

  it('skips validation for an action other than create/update (e.g. publish)', async () => {
    const validate = vi.fn(() => new errors.ValidationError('should not run'))
    const middleware = getRegisteredMiddleware(UID, validate)
    const next = vi.fn()
    const ctx = {
      uid: UID,
      action: 'publish',
      params: { data: {} }
    }

    await middleware(ctx, next)

    expect(validate).not.toHaveBeenCalled()
    expect(next).toHaveBeenCalledTimes(1)
  })

  it('validates a content-manager-originating write and a public-API-originating write identically, since both produce the same ctx.params.data shape by the time this middleware runs', async () => {
    const validate = vi.fn((body: Record<string, unknown>) =>
      body.ctaStrip
        ? undefined
        : new errors.ValidationError('ctaStrip required')
    )
    const middleware = getRegisteredMiddleware(UID, validate)
    const next = vi.fn()

    // content-manager: documentManager.create/update calls
    // strapi.documents(uid).create/update({ data: sanitizedBody, ... })
    const fromContentManager = {
      uid: UID,
      action: 'update',
      params: { data: { ctaStrip: { heading: 'h' } } }
    }
    await middleware(fromContentManager, next)
    expect(next).toHaveBeenCalledTimes(1)

    // public REST API: core-api controller strips its own `{ data }` envelope
    // before calling strapi.documents(uid).create/update — ctx.params.data
    // ends up the same shape, not a nested `{ data: { data: ... } }`.
    const fromPublicApi = {
      uid: UID,
      action: 'create',
      params: { data: { ctaStrip: { heading: 'h' } } }
    }
    await middleware(fromPublicApi, next)
    expect(next).toHaveBeenCalledTimes(2)
  })
})

describe('assertUploadWithinLimit', () => {
  // Strapi hands the provider a size in kilobytes, not bytes.
  const kb = (bytes: number) => bytes / 1000

  it('rejects an image over 2 MB, naming its real size', () => {
    const file = {
      hash: 'h',
      ext: '.jpg',
      mime: 'image/jpeg',
      name: 'hero.jpg'
    }

    expect(() =>
      assertUploadWithinLimit(
        { ...file, size: kb(3 * 1024 * 1024) },
        'hero.jpg'
      )
    ).toThrow(/hero\.jpg.*3\.00 MB.*2 MB/s)
  })

  it('accepts an image under 2 MB', () => {
    const file = {
      hash: 'h',
      ext: '.jpg',
      mime: 'image/jpeg',
      size: kb(1.5 * 1024 * 1024)
    }

    expect(() => assertUploadWithinLimit(file, 'hero.jpg')).not.toThrow()
  })

  it('holds non-image media to the 5 MB limit instead of the image one', () => {
    const clip = { hash: 'h', ext: '.mp4', mime: 'video/mp4' }

    expect(() =>
      assertUploadWithinLimit(
        { ...clip, size: kb(4 * 1024 * 1024) },
        'clip.mp4'
      )
    ).not.toThrow()
    expect(() =>
      assertUploadWithinLimit(
        { ...clip, size: kb(6 * 1024 * 1024) },
        'clip.mp4'
      )
    ).toThrow(/clip\.mp4.*6\.00 MB.*5 MB/s)
  })

  it('falls back to the buffer length, which is already in bytes', () => {
    const file = {
      hash: 'h',
      ext: '.png',
      mime: 'image/png',
      buffer: Buffer.alloc(3 * 1024 * 1024)
    }

    expect(() => assertUploadWithinLimit(file, 'hero.png')).toThrow(/3\.00 MB/)
  })

  it('defers to the mid-stream check when the size is unknown', () => {
    const file = { hash: 'h', ext: '.png', mime: 'image/png' }

    expect(() => assertUploadWithinLimit(file, 'hero.png')).not.toThrow()
  })
})

describe('createCheckFileSize', () => {
  const oversized = {
    hash: 'h',
    ext: '.jpg',
    mime: 'image/jpeg',
    name: 'hero.jpg',
    size: 3 * 1024
  }

  it('awaits the wrapped check so its rejection propagates', async () => {
    // Regression guard: dropping this promise surfaced as an unhandled
    // rejection that killed the Strapi process (INTORG-1000).
    const original = vi.fn(() =>
      Promise.reject(new errors.PayloadTooLargeError('too big'))
    )
    const checkFileSize = createCheckFileSize(original)
    const withinOurLimits = {
      hash: 'h',
      ext: '.mp4',
      mime: 'video/mp4',
      size: 1
    }

    await expect(checkFileSize(withinOurLimits)).rejects.toThrow('too big')
  })

  it('reports our limit before deferring to the wrapped check', async () => {
    const original = vi.fn(() => Promise.resolve())
    const checkFileSize = createCheckFileSize(original)

    await expect(checkFileSize(oversized)).rejects.toThrow(/2 MB limit/)
    expect(original).not.toHaveBeenCalled()
  })

  it('works when the provider has no size check of its own', async () => {
    await expect(createCheckFileSize()(oversized)).rejects.toThrow(/2 MB limit/)
  })
})

describe('overrideUploadProvider', () => {
  const tempDirs: string[] = []

  afterEach(() => {
    for (const dir of tempDirs.splice(0)) {
      fs.rmSync(dir, { recursive: true, force: true })
    }
  })

  function overrideWithTempPublicDir() {
    const publicDir = fs.mkdtempSync(path.join(os.tmpdir(), 'upload-provider-'))
    tempDirs.push(publicDir)
    const provider: Record<string, unknown> = {
      upload: vi.fn(),
      uploadStream: vi.fn(),
      delete: vi.fn(),
      checkFileSize: vi.fn(),
      replace: vi.fn(),
      replaceStream: vi.fn()
    }
    const strapi = {
      plugin: () => ({ provider }),
      dirs: { static: { public: publicDir } },
      log: { info: vi.fn(), warn: vi.fn() }
    } as unknown as Parameters<typeof overrideUploadProvider>[0]
    overrideUploadProvider(strapi)
    return { provider, publicDir }
  }

  // The local provider's replace methods write to public/uploads/ and skip
  // the image size limit. Without them, Strapi replaces a file with delete
  // and upload, which go through this override.
  it('removes the provider replace methods', () => {
    const { provider } = overrideWithTempPublicDir()
    expect(provider.replace).toBeUndefined()
    expect(provider.replaceStream).toBeUndefined()
  })

  it('writes uploads under uploads/img/original', async () => {
    const { provider, publicDir } = overrideWithTempPublicDir()
    const file = {
      hash: 'abc',
      ext: '.txt',
      mime: 'text/plain',
      buffer: Buffer.from('x')
    }
    await (provider.upload as (f: typeof file) => Promise<void>)(file)
    expect(
      fs.existsSync(path.join(publicDir, 'uploads/img/original/abc.txt'))
    ).toBe(true)
    expect((file as { url?: string }).url).toBe('/uploads/img/original/abc.txt')
  })

  function writeFile(publicDir: string, relativePath: string): string {
    const filePath = path.join(publicDir, relativePath)
    fs.mkdirSync(path.dirname(filePath), { recursive: true })
    fs.writeFileSync(filePath, 'x')
    return filePath
  }

  it('deletes an upload by its url', async () => {
    const { provider, publicDir } = overrideWithTempPublicDir()
    const upload = writeFile(publicDir, 'uploads/img/original/abc.png')
    await (provider.delete as (f: object) => Promise<void>)({
      hash: 'abc',
      ext: '.png',
      url: '/uploads/img/original/abc.png'
    })
    expect(fs.existsSync(upload)).toBe(false)
  })

  // public/img is repo-owned and git sync never stages it, so a delete there
  // left the VM checkout dirty and broke its next pull.
  it('refuses to delete a repo image and leaves both files on disk', async () => {
    const { provider, publicDir } = overrideWithTempPublicDir()
    const repoImage = writeFile(publicDir, 'img/logo.png')
    const sameNameUpload = writeFile(publicDir, 'uploads/img/original/logo.png')
    await expect(
      (provider.delete as (f: object) => Promise<void>)({
        hash: 'logo',
        ext: '.png',
        name: 'logo.png',
        url: '/img/logo.png'
      })
    ).rejects.toThrow(/can't be deleted or replaced/)
    // Strapi's authorize middleware reduces any other ForbiddenError to a
    // bare "Forbidden"; only a PolicyError keeps the message for the editor.
    // A unit test can't see that layer, so this pins the type instead.
    await expect(
      (provider.delete as (f: object) => Promise<void>)({
        url: '/img/logo.png'
      })
    ).rejects.toBeInstanceOf(errors.PolicyError)
    expect(fs.existsSync(repoImage)).toBe(true)
    expect(fs.existsSync(sameNameUpload)).toBe(true)
  })

  it('ignores an upload that is already gone', async () => {
    const { provider } = overrideWithTempPublicDir()
    await expect(
      (provider.delete as (f: object) => Promise<void>)({
        hash: 'gone',
        ext: '.png',
        url: '/uploads/img/original/gone.png'
      })
    ).resolves.toBeUndefined()
  })
})

describe('guardBatchUploadDeletes', () => {
  const UPLOAD = { id: 1, name: 'a.png', url: '/uploads/img/original/a.png' }
  const REPO_IMAGE = { id: 2, name: 'logo.png', url: '/img/logo.png' }

  function guardWith(records: object[]) {
    const strapiDeleteFiles = vi.fn(async () => records)
    const fileService = { deleteByIds: strapiDeleteFiles }
    const folderService = {
      deleteByIds: vi.fn(
        async (
          _ids: number[],
          options?: { validateFiles?: (files: object[]) => Promise<void> }
        ) => {
          await options?.validateFiles?.(records)
          return {}
        }
      )
    }
    const services: Record<string, object> = {
      file: fileService,
      folder: folderService
    }
    const strapi = {
      plugin: () => ({ service: (name: string) => services[name] }),
      dirs: { static: { public: '/repo/public' } },
      db: { query: () => ({ findMany: async () => records }) },
      log: { info: vi.fn(), warn: vi.fn() }
    } as unknown as Parameters<typeof guardBatchUploadDeletes>[0]
    guardBatchUploadDeletes(strapi)
    return {
      strapiDeleteFiles,
      deleteFiles: fileService.deleteByIds as (
        ids: number[]
      ) => Promise<unknown>,
      deleteFolders: folderService.deleteByIds as (
        ids: number[],
        options?: { validateFiles?: (files: object[]) => Promise<void> }
      ) => Promise<unknown>
    }
  }

  // Strapi removes a batch with one Promise.all, so a refusal per file still
  // let the uploads in the same batch be deleted.
  it('refuses a mixed bulk delete before removing anything', async () => {
    const { deleteFiles, strapiDeleteFiles } = guardWith([UPLOAD, REPO_IMAGE])
    await expect(deleteFiles([1, 2])).rejects.toBeInstanceOf(errors.PolicyError)
    expect(strapiDeleteFiles).not.toHaveBeenCalled()
  })

  it('lets a bulk delete of uploads through', async () => {
    const { deleteFiles } = guardWith([UPLOAD])
    await expect(deleteFiles([1])).resolves.toEqual([UPLOAD])
  })

  it('refuses a folder holding a repo image and keeps the caller check', async () => {
    const { deleteFolders } = guardWith([UPLOAD, REPO_IMAGE])
    const callerCheck = vi.fn(async () => {})
    await expect(
      deleteFolders([9], { validateFiles: callerCheck })
    ).rejects.toThrow(/“logo.png” is a site image/)
    expect(callerCheck).not.toHaveBeenCalled()
  })

  it('runs the caller check for a folder of uploads', async () => {
    const { deleteFolders } = guardWith([UPLOAD])
    const callerCheck = vi.fn(async () => {})
    await deleteFolders([9], { validateFiles: callerCheck })
    expect(callerCheck).toHaveBeenCalledWith([UPLOAD])
  })
})

describe('registerGrantSlugSiblingValidation', () => {
  const GRANT_PAGE = 'api::grant-page.grant-page'
  const OVERVIEW = 'api::grant-overview-page.grant-overview-page'

  type Middleware = (
    ctx: {
      uid: string
      action: string
      params: { data?: Record<string, unknown>; locale?: string }
    },
    next: () => Promise<void>
  ) => Promise<void>

  // A grant page already holds /foo/ in English; overview pages hold nothing.
  function register(isSyncRequest: boolean) {
    const use = vi.fn()
    const findMany = vi.fn(async (options: Record<string, unknown>) =>
      options.locale === 'en' ? [{ documentId: 'g1', pathSlug: '/foo/' }] : []
    )
    const documents = Object.assign(
      vi.fn((uid: string) =>
        uid === GRANT_PAGE
          ? { findMany, findOne: vi.fn(async () => null) }
          : { findMany: vi.fn(async () => []), findOne: vi.fn() }
      ),
      { use }
    )
    registerGrantSlugSiblingValidation({ documents }, () => isSyncRequest)
    const middlewares = use.mock.calls.map(([m]) => m as Middleware)
    return { middlewares, findMany }
  }

  async function saveOverview(middlewares: Middleware[]) {
    const next = vi.fn(async () => {})
    const ctx = {
      uid: OVERVIEW,
      action: 'update',
      params: { data: { pathSlug: '/foo/' }, locale: 'en' }
    }
    for (const middleware of middlewares) await middleware(ctx, next)
    return next
  }

  it('rejects an admin save whose slug the other collection holds', async () => {
    const { middlewares } = register(false)

    await expect(saveOverview(middlewares)).rejects.toThrow(
      'already used by a Grant Page'
    )
  })

  // A commit can move a slug between the collections; the sync may save the
  // new owner first, and must not stop halfway (Jonathan, #867).
  it('lets a sync request through without querying', async () => {
    const { middlewares, findMany } = register(true)

    const next = await saveOverview(middlewares)

    expect(next).toHaveBeenCalled()
    expect(findMany).not.toHaveBeenCalled()
  })
})

// validatePathSlugFormat is registered per uid (INTORG-574), so a new content
// type with a pathSlug would otherwise skip it silently.
describe('PATH_SLUG_UIDS', () => {
  it('lists every content type that has a pathSlug', () => {
    const apiDir = path.join(__dirname, 'api')
    const withPathSlug = fs
      .readdirSync(apiDir)
      .flatMap((api) => {
        const typesDir = path.join(apiDir, api, 'content-types')
        if (!fs.existsSync(typesDir)) return []
        return fs.readdirSync(typesDir).map((type) => {
          const schema = JSON.parse(
            fs.readFileSync(path.join(typesDir, type, 'schema.json'), 'utf8')
          ) as { attributes: Record<string, unknown> }
          return 'pathSlug' in schema.attributes ? `api::${api}.${type}` : null
        })
      })
      .filter((uid): uid is string => uid !== null)
      .sort()

    expect([...PATH_SLUG_UIDS].sort()).toEqual(withPathSlug)
  })
})

describe('registerPathSlugValidation', () => {
  const UID = 'api::foundation-page.foundation-page'
  const BLOG = 'api::foundation-blog-post.foundation-blog-post'

  type Middleware = (
    ctx: {
      uid: string
      action: string
      params: { data?: Record<string, unknown>; documentId?: string }
    },
    next: () => Promise<void>
  ) => Promise<void>

  function register(): Middleware {
    const use = vi.fn()
    registerPathSlugValidation({ documents: { use } })
    return use.mock.calls[0][0] as Middleware
  }

  async function run(uid: string, action: string, data?: object) {
    const next = vi.fn(async () => {})
    const result = register()(
      { uid, action, params: { data: data as Record<string, unknown> } },
      next
    )
    return { result, next }
  }

  it.each(['create', 'update', 'clone'])(
    'rejects a bad pathSlug on %s',
    async (action) => {
      const { result, next } = await run(UID, action, { pathSlug: '/a%b/' })
      await expect(result).rejects.toBeInstanceOf(errors.ValidationError)
      expect(next).not.toHaveBeenCalled()
    }
  )

  // Duplicate is `clone`, which skipped every create/update check.
  it('lets a clone with a valid pathSlug through', async () => {
    const { result, next } = await run(UID, 'clone', { pathSlug: '/copy/' })
    await result
    expect(next).toHaveBeenCalledOnce()
  })

  // A save is the publish (draftAndPublish is off), and the MDX export needs
  // a slug. The blog's uid isn't `required`, so this is its required check:
  // without it the export threw and the editor saw a bare 500.
  it('refuses to create a blog post with no pathSlug', async () => {
    const { result } = await run(BLOG, 'create', { title: 'A post' })
    await expect(result).rejects.toMatchObject({
      details: {
        errors: [expect.objectContaining({ path: ['pathSlug'] })]
      }
    })
  })

  it('lets an update leave the pathSlug out', async () => {
    const { result, next } = await run(BLOG, 'update', { title: 'Renamed' })
    await result
    expect(next).toHaveBeenCalledOnce()
  })

  it('refuses an update that blanks the pathSlug', async () => {
    const { result } = await run(BLOG, 'update', { pathSlug: null })
    await expect(result).rejects.toBeInstanceOf(errors.ValidationError)
  })

  // /blog/[id] takes one param; a nested blog slug broke the staging build.
  it('rejects a nested pathSlug on a blog post only', async () => {
    const data = { pathSlug: '/foundation-blog-post/carlos-madrigal/' }
    await expect(
      (await run(BLOG, 'create', data)).result
    ).rejects.toBeInstanceOf(errors.ValidationError)
    const page = await run(UID, 'create', data)
    await page.result
    expect(page.next).toHaveBeenCalledOnce()
  })

  it('leaves other actions and content types alone', async () => {
    const publish = await run(UID, 'publish')
    await publish.result
    expect(publish.next).toHaveBeenCalledOnce()
    const redirect = await run('api::redirect.redirect', 'create', {
      pathSlug: '/a%b/'
    })
    await redirect.result
    expect(redirect.next).toHaveBeenCalledOnce()
  })
})

describe('registerPathSlugLocaleSync', () => {
  const PAGE = 'api::foundation-page.foundation-page'
  const FAQ = 'api::faq.faq'
  const GRANT_PAGE = 'api::grant-page.grant-page'
  const OVERVIEW = 'api::grant-overview-page.grant-overview-page'

  type Middleware = (
    ctx: {
      uid: string
      action: string
      params: {
        documentId?: string
        locale?: string
        data?: Record<string, unknown>
      }
    },
    next: () => Promise<unknown>
  ) => Promise<unknown>

  interface Row {
    documentId: string
    locale: string
    pathSlug: string
    section?: string
  }

  // A fake document service over `rows`, answering the two reads the
  // middleware makes: every locale of one document, and the slug checks.
  function register(rowsByUid: Record<string, Row[]>) {
    const use = vi.fn()
    const update = vi.fn(async () => ({}))
    const documents = Object.assign(
      vi.fn((uid: string) => {
        const rows = rowsByUid[uid] ?? []
        return {
          update,
          findOne: vi.fn(
            async (options: { documentId: string; locale: string }) =>
              rows.find(
                (row) =>
                  row.documentId === options.documentId &&
                  row.locale === options.locale
              ) ?? null
          ),
          findMany: vi.fn(
            async (options: {
              locale: string
              filters: Record<string, unknown>
            }) => {
              const { documentId, pathSlug, section } = options.filters as {
                documentId?: string
                pathSlug?: { $in: string[] }
                section?: string
              }
              return rows.filter(
                (row) =>
                  (options.locale === '*' || row.locale === options.locale) &&
                  (!documentId || row.documentId === documentId) &&
                  (!pathSlug || pathSlug.$in.includes(row.pathSlug)) &&
                  (!section || row.section === section)
              )
            }
          )
        }
      }),
      { use }
    )
    const transaction = vi.fn(async <T>(run: () => Promise<T>) => run())
    const getModel = () => ({
      attributes: {
        section: {
          type: 'enumeration',
          pluginOptions: { i18n: { localized: false } }
        }
      }
    })
    registerPathSlugLocaleSync({ documents, db: { transaction }, getModel })
    return { middleware: use.mock.calls[0][0] as Middleware, update }
  }

  const page = (locale: string, pathSlug: string, documentId = 'd1') => ({
    documentId,
    locale,
    pathSlug
  })

  async function rename(
    middleware: Middleware,
    uid: string,
    locale: string,
    data: Record<string, unknown>
  ) {
    const next = vi.fn(async () => ({}))
    const result = middleware(
      { uid, action: 'update', params: { documentId: 'd1', locale, data } },
      next
    )
    return { result, next }
  }

  it('moves English when the Spanish slug is renamed', async () => {
    const { middleware, update } = register({
      [PAGE]: [page('en', '/a/'), page('es', '/a/')]
    })

    const { result, next } = await rename(middleware, PAGE, 'es', {
      pathSlug: '/b/'
    })
    await result

    expect(next).toHaveBeenCalledOnce()
    expect(update).toHaveBeenCalledWith({
      documentId: 'd1',
      locale: 'en',
      data: { pathSlug: '/b/' }
    })
  })

  it('refuses a Spanish rename to a slug another English page holds', async () => {
    const { middleware, update } = register({
      [PAGE]: [page('en', '/a/'), page('es', '/a/'), page('en', '/b/', 'd2')]
    })

    const { result, next } = await rename(middleware, PAGE, 'es', {
      pathSlug: '/b/'
    })

    await expect(result).rejects.toThrow(
      'Path Slug "/b/" is already used by another entry. The English version shares this path slug'
    )
    expect(next).not.toHaveBeenCalled()
    expect(update).not.toHaveBeenCalled()
  })

  // FAQ slugs are unique per Section: /faq/ in summit and foundation is fine.
  it('checks a section-scoped slug within its Section', async () => {
    const faq = (locale: string, documentId: string, section: string) => ({
      ...page(locale, '/faq/', documentId),
      section
    })
    const rows = {
      [FAQ]: [
        { ...page('en', '/old/'), section: 'summit' },
        { ...page('es', '/old/'), section: 'summit' },
        faq('en', 'd2', 'foundation')
      ]
    }

    const free = register(rows)
    const { result } = await rename(free.middleware, FAQ, 'es', {
      pathSlug: '/faq/',
      section: 'summit'
    })
    await result
    expect(free.update).toHaveBeenCalledWith({
      documentId: 'd1',
      locale: 'en',
      data: { pathSlug: '/faq/', section: 'summit' }
    })

    const taken = register({ [FAQ]: [...rows[FAQ], faq('en', 'd3', 'summit')] })
    const refused = await rename(taken.middleware, FAQ, 'es', {
      pathSlug: '/faq/',
      section: 'summit'
    })
    await expect(refused.result).rejects.toThrow(
      'is already used by another summit entry'
    )
  })

  // Grant pages and grant overview pages share the /grant/ URL tree.
  it('refuses a slug an English grant overview page holds', async () => {
    const { middleware } = register({
      [GRANT_PAGE]: [page('en', '/a/'), page('es', '/a/')],
      [OVERVIEW]: [page('en', '/b/', 'o1')]
    })

    const { result } = await rename(middleware, GRANT_PAGE, 'es', {
      pathSlug: '/b/'
    })

    await expect(result).rejects.toThrow(
      'Path Slug "/b/" is already used by a Grant Overview Page.'
    )
  })

  it('gives a new Spanish locale the English slug', async () => {
    const { middleware, update } = register({ [PAGE]: [page('en', '/a/')] })
    const data: Record<string, unknown> = { pathSlug: '/typed/' }

    const { result } = await rename(middleware, PAGE, 'es', data)
    await result

    expect(data.pathSlug).toBe('/a/')
    expect(update).not.toHaveBeenCalled()
  })
})

describe('registerDocumentValidation on a slug follow-up save', () => {
  it('skips the checks of the whole entry', async () => {
    const use = vi.fn()
    const validate = vi.fn(
      () => new errors.ValidationError('Title is required.')
    )
    registerDocumentValidation({ documents: { use } }, 'api::faq.faq', validate)
    const middleware = use.mock.calls[0][0] as (
      ctx: { uid: string; action: string; params: Record<string, unknown> },
      next: () => Promise<unknown>
    ) => Promise<unknown>
    const ctx = {
      uid: 'api::faq.faq',
      action: 'update',
      params: { data: { pathSlug: '/b/' } }
    }
    const next = vi.fn(async () => 'saved')

    await expect(
      runAsLocaleSlugFollowUp(() => middleware(ctx, next))
    ).resolves.toBe('saved')
    expect(validate).not.toHaveBeenCalled()
    await expect(middleware(ctx, next)).rejects.toThrow('Title is required.')
  })
})

describe('sharedScalarFields', () => {
  it('lists the scalar fields every locale shares', () => {
    const localized = { pluginOptions: { i18n: { localized: true } } }
    const shared = { pluginOptions: { i18n: { localized: false } } }
    expect(
      sharedScalarFields({
        attributes: {
          title: { type: 'string', ...localized },
          section: { type: 'enumeration', ...shared },
          draft: { type: 'boolean', ...shared },
          // Not copied: they hold other rows, not a value.
          hero: { type: 'component', ...shared },
          content: { type: 'dynamiczone', ...shared },
          image: { type: 'media', ...shared },
          author: { type: 'relation', ...shared },
          // No i18n option: Strapi treats it as localized.
          pathSlug: { type: 'string' }
        }
      })
    ).toEqual(['section', 'draft'])
  })

  it('lists nothing for a missing model', () => {
    expect(sharedScalarFields(undefined)).toEqual([])
  })
})
