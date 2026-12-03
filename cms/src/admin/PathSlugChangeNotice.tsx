import {
  unstable_useContentManagerContext,
  unstable_useDocument,
  useForm,
  useQueryParams
} from '@strapi/strapi/admin'
import { Box, Typography } from '@strapi/design-system'
import { defaultLang } from '../utils/locales'
import { changedPathSlug, pathSlugChangeNotice } from '../utils/pathSlugField'

const PATH_SLUG_FIELD = 'pathSlug'
const GAP_BELOW_ACTIONS = '10px'

interface LocaleQuery {
  plugins?: { i18n?: { locale?: string } }
}

/**
 * The notice under Save while the editor has changed the path slug (ADR-004,
 * INTORG-1394). Every locale shares the slug, so saving moves the other
 * language's page too (see `cms/src/utils/pathSlugLocaleSync.ts`), and the
 * editor should know before they save, not after.
 *
 * The live region is rendered whenever the entry has a path slug, so screen
 * readers announce the notice when it appears rather than missing a region
 * that was created already holding it.
 */
export function PathSlugChangeNotice() {
  const hasPathSlug = useForm(
    'PathSlugChangeNotice',
    (state) => PATH_SLUG_FIELD in state.values
  )
  const changed = useForm('PathSlugChangeNotice', (state) =>
    changedPathSlug(
      state.initialValues[PATH_SLUG_FIELD],
      state.values[PATH_SLUG_FIELD]
    )
  )
  if (!hasPathSlug) return null

  return (
    <Box role="status" width="100%" style={{ marginTop: GAP_BELOW_ACTIONS }}>
      {changed ? <OtherLocalesNotice slug={changed} /> : null}
    </Box>
  )
}

/** Mounted only once the slug changed, so it fetches the locales only then. */
function OtherLocalesNotice({ slug }: { slug: string }) {
  const { model, collectionType, id } = unstable_useContentManagerContext()
  const [{ query }] = useQueryParams<LocaleQuery>()
  const locale = query.plugins?.i18n?.locale ?? defaultLang
  const { meta } = unstable_useDocument(
    { model, collectionType, documentId: id, params: { locale } },
    { skip: !id }
  )

  const otherLocales = (meta?.availableLocales ?? [])
    .map((entry) => entry.locale)
    .filter((other): other is string => !!other && other !== locale)
  if (otherLocales.length === 0) return null

  return (
    <Box background="warning100" borderColor="warning200" hasRadius padding={3}>
      <Typography variant="pi" textColor="neutral800" tag="p">
        {pathSlugChangeNotice(otherLocales, slug)}
      </Typography>
    </Box>
  )
}
