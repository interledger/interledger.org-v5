/**
 * Expected values for E2E tests, read from the repo instead of hard-coded.
 * UI strings come from `src/data/ui.ts` and menu entries from the navigation
 * JSON, so a copy change or a Strapi menu edit does not break a test.
 * Never read MDX body text here: editors change it at any time.
 */
import foundationNavigationEn from '../../src/config/foundation-navigation.json' with { type: 'json' }
import foundationNavigationEs from '../../src/config/foundation-navigation.es.json' with { type: 'json' }
import summitNavigationEn from '../../src/config/summit-navigation.json' with { type: 'json' }
import { ui } from '../../src/data/ui'
import type {
  MenuGroup,
  MenuItem,
  NavigationData
} from '../../src/types/navigation'
import { formatDocumentTitle } from '../../src/utils/shared/documentTitle'

export type Locale = keyof typeof ui
export type UiKey = keyof (typeof ui)['en']

/**
 * A UI string with its `{name}` placeholders filled in. An empty translation
 * falls back to English, as `useTranslations` does on the site.
 */
export function uiString(
  key: UiKey,
  locale: Locale = 'en',
  values: Record<string, string> = {}
): string {
  const template =
    (ui[locale] as Partial<Record<UiKey, string>>)[key] || ui.en[key]
  return Object.entries(values).reduce(
    (text, [name, value]) => text.replaceAll(`{${name}}`, value),
    template
  )
}

/** Navigation configs, as `src/utils/main/navigation.ts` reads them. */
export const FOUNDATION_NAVIGATION: Record<Locale, NavigationData> = {
  en: foundationNavigationEn as NavigationData,
  es: foundationNavigationEs as NavigationData
}
export const SUMMIT_NAVIGATION = summitNavigationEn as NavigationData

/** Document title of a foundation page whose title equals the site name. */
export const FOUNDATION_HOME_TITLE = formatDocumentTitle(
  uiString('site.title.foundation')
)

type InternalMenuItem = MenuItem & { href: string }

export interface SubmenuLink {
  groupLabel: string
  item: InternalMenuItem
}

function isInternalLink(item: MenuItem): item is InternalMenuItem {
  return Boolean(item.href?.startsWith('/')) && !item.openInNewTab
}

/**
 * The links a submenu panel shows. `FoundationNavMenu.astro` renders the
 * subgroups when there are any and ignores `items`, so follow that order.
 */
export function renderedSubmenuItems(group: MenuGroup): MenuItem[] {
  if (group.subGroups?.length) {
    return group.subGroups.flatMap((subGroup) => subGroup.items)
  }
  return group.items ?? []
}

/** Groups that open a panel. A group with its own href is a plain link. */
export function submenuGroups(navigation: NavigationData): MenuGroup[] {
  return navigation.mainMenu.filter(
    (group) => !group.href && renderedSubmenuItems(group).length > 0
  )
}

/** The first internal link in a submenu panel of `navigation`. */
export function firstSubmenuLink(
  navigation: NavigationData = FOUNDATION_NAVIGATION.en,
  { exceptHref }: { exceptHref?: string } = {}
): SubmenuLink {
  for (const group of submenuGroups(navigation)) {
    const item = renderedSubmenuItems(group)
      .filter(isInternalLink)
      .find((candidate) => candidate.href !== exceptHref)
    if (item) return { groupLabel: group.label, item }
  }
  throw new Error('The navigation config has no submenu with an internal link')
}
