/**
 * Every translation shares its English original's pathSlug and filename
 * (ADR-004, INTORG-1394): a Spanish page is served at /es/<english slug>, so
 * a different slug moves the page and breaks every /es/<english-slug>/ link.
 *
 * Strapi keeps the locales equal on save. This check covers what skips
 * Strapi: a file edited in the repo. Two callers share it, the content test
 * (src/contentTranslationSlugs.test.ts) and the MDX → Strapi sync
 * (cms/scripts/sync-mdx/syncCoordinator.ts), which refuses a mismatched file
 * before its slug can rename the English entry.
 *
 * Kept in src/schemas, free of imports, for the reason given in
 * ./tsconfig.json: the CMS suite imports it with only cms/ installed.
 */

const DEFAULT_LOCALE = 'en'

/** One MDX file of a collection, as the check needs it. */
export interface TranslationFile {
  /** Path inside the collection folder: `about-us.mdx`, `es/about-us.mdx`. */
  path: string
  locale: string
  pathSlug: string
  /** The English pathSlug a translation localizes. */
  localizes?: string | null
  /** Non-localized, so a translation always shares its original's. */
  section?: string | null
}

export interface TranslationRules {
  /**
   * The pathSlug is relative to the `section` (faqs, profiles, reports), so
   * an original is found by section and slug. Matches the sync's
   * `sectionScopedIdentity`.
   */
  sectionScoped?: boolean
  /**
   * Filenames start with a per-locale date (`2025-01-02-my-post.mdx`, the
   * blog). The date may differ between languages, so only the rest of the
   * name has to match.
   */
  datedFilenames?: boolean
}

export type TranslationMismatchKind =
  'missing-original' | 'slug-differs' | 'filename-differs'

export interface TranslationMismatch {
  /** The translation's path inside the collection folder. */
  path: string
  kind: TranslationMismatchKind
  message: string
}

const DATE_PREFIX = /^\d{4}-\d{2}-\d{2}-/

function bareSlug(slug: string): string {
  return slug.trim().replace(/^\/+|\/+$/g, '')
}

function originalKey(
  slug: string,
  section: string | null | undefined,
  rules: TranslationRules
): string {
  const scope = rules.sectionScoped ? (section ?? '') : ''
  return `${scope}:${bareSlug(slug)}`
}

/** `es/tech/overview.mdx` → `tech/overview.mdx`: the English name it needs. */
function withoutLocaleFolder(file: TranslationFile): string {
  const prefix = `${file.locale}/`
  return file.path.startsWith(prefix)
    ? file.path.slice(prefix.length)
    : file.path
}

function comparableName(name: string, rules: TranslationRules): string {
  if (!rules.datedFilenames) return name
  const slash = name.lastIndexOf('/') + 1
  return name.slice(0, slash) + name.slice(slash).replace(DATE_PREFIX, '')
}

/**
 * Translations whose slug or filename differs from their English original's,
 * or whose `localizes` names no English file. A translation without
 * `localizes` is skipped: deleting an English entry in Strapi leaves its
 * translation that way on purpose, unrouted.
 */
export function findTranslationMismatches(
  files: readonly TranslationFile[],
  rules: TranslationRules = {}
): TranslationMismatch[] {
  const originals = new Map<string, TranslationFile>()
  for (const file of files) {
    if (file.locale !== DEFAULT_LOCALE) continue
    originals.set(originalKey(file.pathSlug, file.section, rules), file)
  }

  const mismatches: TranslationMismatch[] = []
  for (const file of files) {
    if (file.locale === DEFAULT_LOCALE || !file.localizes) continue
    const mismatch = compareWithOriginal(file, originals, rules)
    if (mismatch) mismatches.push(mismatch)
  }
  return mismatches
}

function compareWithOriginal(
  file: TranslationFile,
  originals: ReadonlyMap<string, TranslationFile>,
  rules: TranslationRules
): TranslationMismatch | undefined {
  const localizes = file.localizes ?? ''
  const original = originals.get(originalKey(localizes, file.section, rules))
  if (!original) {
    const where =
      rules.sectionScoped && file.section ? ` in section ${file.section}` : ''
    return {
      path: file.path,
      kind: 'missing-original',
      message: `localizes /${bareSlug(localizes)}/, but no English file${where} has that pathSlug. Restore the English file, or delete this translation with it.`
    }
  }

  if (bareSlug(file.pathSlug) !== bareSlug(original.pathSlug)) {
    return {
      path: file.path,
      kind: 'slug-differs',
      message: `pathSlug /${bareSlug(file.pathSlug)}/ differs from /${bareSlug(original.pathSlug)}/ in ${original.path}. A translation uses its English original's pathSlug: the /es/ prefix is added automatically.`
    }
  }

  const name = withoutLocaleFolder(file)
  if (comparableName(name, rules) !== comparableName(original.path, rules)) {
    return {
      path: file.path,
      kind: 'filename-differs',
      message: `is named ${name}, but its English original is ${original.path}. A translation takes its original's filename.`
    }
  }
  return undefined
}
