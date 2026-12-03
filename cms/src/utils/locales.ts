/**
 * Locale constants for the MDX export.
 *
 * These live apart from `mdx.ts` so that pure modules such as
 * `mdxFilenames.ts` can read them without pulling in prettier, sharp and the
 * rest of the MDX generation chain.
 */

/** Locale that owns the canonical content. Its files carry no locale folder. */
export const defaultLang = 'en'

/** Every locale the site exports. */
export const LOCALES = [defaultLang, 'es']

/** Locale names an editor recognizes. */
const LOCALE_NAMES: Record<string, string> = {
  en: 'English',
  es: 'Spanish'
}

/** The editor-facing name of a locale; an unknown code stays the code. */
export function localeName(locale: string): string {
  const code = locale.trim() || defaultLang
  return LOCALE_NAMES[code] ?? code
}
