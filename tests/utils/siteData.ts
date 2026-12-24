/**
 * Expected values for E2E tests, read from the repo instead of hard-coded.
 * UI strings come from `src/data/ui.ts` and menu entries from the navigation
 * JSON, so a copy change or a Strapi menu edit does not break a test.
 * Never read MDX body text here: editors change it at any time.
 */
import foundationNavigation from '../../src/config/foundation-navigation.json' with { type: 'json' }
import { ui } from '../../src/data/ui'
import type {
  MenuGroup,
  MenuItem,
  NavigationData
} from '../../src/types/navigation'
import { formatDocumentTitle } from '../../src/utils/shared/documentTitle'

export type Locale = keyof typeof ui
export type UiKey = keyof (typeof ui)['en']

/** A UI string with its `{name}` placeholders filled in. */
export function uiString(
  key: UiKey,
  locale: Locale = 'en',
  values: Record<string, string> = {}
): string {
  const template = (ui[locale] as Record<UiKey, string>)[key]
  return Object.entries(values).reduce(
    (text, [name, value]) => text.replaceAll(`{${name}}`, value),
    template
  )
}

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
function renderedSubmenuItems(group: MenuGroup): MenuItem[] {
  if (group.subGroups?.length) {
    return group.subGroups.flatMap((subGroup) => subGroup.items)
  }
  return group.items ?? []
}

/** The first internal link in a foundation submenu panel. */
export function firstFoundationSubmenuLink(): SubmenuLink {
  const navigation = foundationNavigation as NavigationData
  for (const group of navigation.mainMenu) {
    const item = renderedSubmenuItems(group).find(isInternalLink)
    if (item) return { groupLabel: group.label, item }
  }
  throw new Error(
    'foundation-navigation.json has no submenu with an internal link'
  )
}
