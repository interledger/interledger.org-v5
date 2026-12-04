/**
 * Factory for flat (non-page) Strapi lifecycle hooks.
 * Handles MDX file writes, deletes, and git commits for content types
 * content types with flat frontmatter (hero/description are separate; profile biography
 * uses a paragraph-only dynamic zone exported as MDX body).
 * Used by profile-page and similar non-page content types.
 */

import fs from 'fs'
import path from 'path'
import {
  shouldSkipMdxExport,
  getAdminAuthor,
  resolveUpdateTarget
} from './pageLifecycle'
import { LOCALES, defaultLang, formatMdx } from './mdx'
import { mdxSubpath, type MdxNamingRule } from './mdxFilenames'
import { isSameSlug } from './relativeLinks'
import {
  deleteLocaleMdxFiles,
  removeLocalizesFromLocaleFiles
} from './localeMdxUtils'
import { scheduleGitSync, type SyncContext } from './gitSync'
import { isEnglishFollowUpPending } from './pathSlugLocaleSync'

export interface FlatContentLifecycleConfig<
  T extends {
    pathSlug: string
    name?: string
    locale?: string
    publishedAt?: string
  }
> {
  /** Generates the full MDX file content string for the given entry. */
  generateContent: (entry: T) => string
  /** Returns the output directory for the given locale (undefined = English). */
  getBaseDir: (locale?: string) => string
  /** Label used in log messages and git commit messages, e.g. 'profile-page'. */
  label: string
}

// ── Flat locale MDX lifecycle (export all locales per save) ───────────────────

import type { Core, UID, Modules } from '@strapi/strapi'

declare const strapi: Core.Strapi

export interface FlatLocaleMdxLifecycleConfig<
  T extends {
    pathSlug: string
    section?: string | null
    name?: string
    locale?: string
    documentId?: string
    publishedAt?: string
  },
  U extends UID.ContentType = UID.ContentType
> {
  contentTypeUid: U
  label: string
  getBaseDir: (locale?: string) => string
  /** Receives entry and optional englishSlug for non-en locales (for localizes frontmatter). */
  generateContent: (entry: T, englishSlug?: string) => string
  /**
   * How the filename is derived. `flat-section` prefixes the section for
   * cross-section content types, whose pathSlug is section-relative and so
   * does not identify a file on its own. Defaults to `flat`.
   */
  namingRule?: Extract<MdxNamingRule, 'flat' | 'flat-section'>
  populate?: Modules.Documents.Params.Populate.Any<U>
}

/**
 * Creates lifecycle hooks for flat content types that export all locales per save.
 * Mirrors createPageLifecycle: fetches every locale from Strapi and writes all
 * locale MDX files in one pass, avoiding i18n "modified" badges on other locales.
 */
export function createFlatLocaleMdxLifecycle<
  T extends {
    pathSlug: string
    section?: string | null
    name?: string
    locale?: string
    documentId?: string
    publishedAt?: string
  },
  U extends UID.ContentType = UID.ContentType
>(config: FlatLocaleMdxLifecycleConfig<T, U>) {
  const {
    contentTypeUid,
    label,
    getBaseDir,
    generateContent,
    populate,
    namingRule = 'flat'
  } = config

  function resolveFilename(
    locale: string,
    pathSlug: string,
    section: string | null,
    englishSlug?: string
  ): string {
    return mdxSubpath(namingRule, { pathSlug, locale, englishSlug, section })
  }

  async function fetchPublished(
    documentId: string,
    locale: string
  ): Promise<T | null> {
    try {
      const result = await strapi.documents(contentTypeUid).findOne({
        documentId,
        locale,
        status: 'published',
        ...(populate != null && { populate })
      })
      return result as unknown as T | null
    } catch (error) {
      console.error(
        `Failed to fetch ${label} ${documentId} (${locale}):`,
        error
      )
      return null
    }
  }

  async function writeMdxFile(entry: T, englishSlug?: string): Promise<string> {
    const baseDir = getBaseDir(entry.locale)
    const filename = resolveFilename(
      entry.locale ?? defaultLang,
      entry.pathSlug,
      entry.section ?? null,
      englishSlug
    )
    const filepath = path.join(baseDir, filename)
    await fs.promises.mkdir(baseDir, { recursive: true })
    await fs.promises.writeFile(
      filepath,
      await formatMdx(generateContent(entry, englishSlug)),
      'utf-8'
    )
    console.log(`✅ Generated ${label} MDX: ${filepath}`)
    return filepath
  }

  /**
   * An entry with the document's section. `section` is not localized, but
   * Strapi copies a change to the other locale only after the save's own
   * export has run, so the other locale's row still holds the old section.
   */
  function withSection(
    entry: T | null,
    section: string | null | undefined
  ): T | null {
    if (!entry || section === undefined) return entry
    return { ...entry, section }
  }

  /**
   * Write every locale's file. `section` is the document's section as the
   * save that triggered this left it (see `withSection`); without it, the
   * English entry's is used.
   */
  async function exportAllLocales(
    documentId: string,
    section?: string | null
  ): Promise<string[]> {
    const filepaths: string[] = []
    const englishEntry = await fetchPublished(documentId, 'en')
    const englishSlug = englishEntry?.pathSlug
    const sharedSection =
      section !== undefined ? section : englishEntry?.section

    for (const locale of LOCALES) {
      try {
        const entry = withSection(
          locale === 'en'
            ? englishEntry
            : await fetchPublished(documentId, locale),
          sharedSection
        )
        if (!entry) {
          console.log(`⏭️  No published ${locale} ${label} for ${documentId}`)
          continue
        }
        const filepath = await writeMdxFile(entry, englishSlug)
        filepaths.push(filepath)
      } catch (error) {
        console.error(
          `⚠️  Failed to export ${locale} ${label} for ${documentId}:`,
          error
        )
      }
    }
    return filepaths
  }

  function getFilePath(
    locale: string,
    pathSlug: string,
    section: string | null
  ): string {
    return path.join(
      getBaseDir(locale),
      resolveFilename(locale, pathSlug, section)
    )
  }

  function deleteMdxIfExists(filepath: string, locale: string): void {
    if (!fs.existsSync(filepath)) return
    try {
      fs.unlinkSync(filepath)
      console.log(`🗑️  Deleted old ${locale} ${label} MDX: ${filepath}`)
    } catch (error) {
      console.error(`Failed to delete ${label} MDX: ${filepath}`, error)
    }
  }

  /**
   * Delete old MDX files for all locales when the EN slug or the section
   * changes. All locale filenames use the EN slug (via resolveFilenameSlug),
   * and for cross-section types the section is part of the filename too.
   */
  function deleteOldFiles(oldEnSlug: string, oldSection: string | null): void {
    for (const locale of LOCALES) {
      const filepath = getFilePath(locale, oldEnSlug, oldSection)
      deleteMdxIfExists(filepath, locale)
    }
  }

  return {
    async afterCreate(event: { result?: T }) {
      const { result } = event
      if (shouldSkipMdxExport()) return
      if (!result?.documentId || !result.publishedAt) return

      console.log(
        `📝 Creating ${label} MDX for all locales: ${result.pathSlug}`
      )
      await exportAllLocales(result.documentId)
      const ctx: SyncContext = {
        slug: result.pathSlug,
        action: 'create',
        author: getAdminAuthor()
      }
      scheduleGitSync(label, ctx)
    },
    async beforeUpdate(event: {
      params?: {
        locale?: string
        documentId?: string
        data?: { documentId?: string; locale?: string }
        where?: Record<string, unknown>
      }
      state: { oldPathSlug?: string; oldSection?: string | null }
    }) {
      if (shouldSkipMdxExport() || isEnglishFollowUpPending()) return
      const target = await resolveUpdateTarget(event, contentTypeUid)
      if (target instanceof Error) {
        console.error(`⚠️  ${target.message}`)
        return
      }
      if (!target) return
      const { documentId } = target

      // Stash the EN slug and section: both feed the locale filenames.
      const enEntry = await fetchPublished(documentId, defaultLang)
      if (!enEntry?.pathSlug) return

      event.state.oldPathSlug = enEntry.pathSlug
      event.state.oldSection = enEntry.section ?? null
    },
    async afterUpdate(event: {
      result?: T
      state: { oldPathSlug?: string; oldSection?: string | null }
    }) {
      const { result } = event
      if (shouldSkipMdxExport()) return
      // A translation's rename: the English follow-up moves every file. The
      // English entry still holds the old slug here, so an export would write
      // the old name under the new section, a file nothing deletes.
      if (isEnglishFollowUpPending()) return
      if (!result?.documentId || !result.publishedAt) return

      const { oldPathSlug, oldSection = null } = event.state

      // Re-fetch EN to get the current slug. The section comes from the saved
      // row: it is shared, and a Spanish save changes it before Strapi copies
      // it to the English row.
      const enEntry = await fetchPublished(result.documentId, defaultLang)
      const currentEnSlug = enEntry?.pathSlug
      const currentSection = result.section ?? enEntry?.section ?? null

      const filenameChanged =
        Boolean(oldPathSlug) &&
        Boolean(currentEnSlug) &&
        (!isSameSlug(oldPathSlug ?? '', currentEnSlug ?? '') ||
          oldSection !== currentSection)

      if (filenameChanged && oldPathSlug) {
        console.log(
          `🗑️  ${label} moved from "${resolveFilename(defaultLang, oldPathSlug, oldSection)}" to "${resolveFilename(defaultLang, currentEnSlug!, currentSection)}", deleting old MDX files`
        )
        deleteOldFiles(oldPathSlug, oldSection)
      }

      console.log(
        `📝 Updating ${label} MDX for all locales: ${result.pathSlug}`
      )
      await exportAllLocales(result.documentId, currentSection)
      const ctx: SyncContext = {
        slug: result.pathSlug,
        action: 'update',
        author: getAdminAuthor()
      }
      scheduleGitSync(label, ctx)
    },
    async afterDelete(event: { result?: T }) {
      const { result } = event
      if (shouldSkipMdxExport()) return
      if (!result?.documentId) return

      const locale = result.locale || defaultLang

      const section = result.section ?? null

      if (locale === defaultLang) {
        // Non-English files are named after the English slug, so this cascades to them too.
        console.log(
          `🗑️  Deleting ${label} MDX for all locales: ${result.pathSlug}`
        )
        removeLocalizesFromLocaleFiles(
          result.pathSlug,
          (loc) => getBaseDir(loc),
          label,
          section
        )
        deleteLocaleMdxFiles(
          (loc) => getFilePath(loc, result.pathSlug, section),
          label
        )
      } else {
        // Non-English files are named after the English slug, not their own.
        const enEntry = await fetchPublished(result.documentId, defaultLang)
        const filename = resolveFilename(
          locale,
          result.pathSlug,
          section,
          enEntry?.pathSlug
        )
        const filepath = path.join(getBaseDir(locale), filename)
        if (fs.existsSync(filepath)) {
          try {
            fs.unlinkSync(filepath)
            console.log(`🗑️  Deleted ${locale} ${label} MDX: ${filepath}`)
          } catch (error) {
            console.error(
              `Failed to delete ${locale} ${label} MDX: ${filepath}`,
              error
            )
          }
        }
      }

      const ctx: SyncContext = {
        slug: result.pathSlug,
        action: 'delete',
        author: getAdminAuthor()
      }
      scheduleGitSync(label, ctx)
    }
  }
}
