// This barrel re-exports utilities from the three lane buckets:
//   shared/: pure helpers safe on either side of the docs/main-site boundary
//   main/:   anything coupled to main-site routing, content collections, or i18 chains
//   docs/:   Starlight-only helpers
// Lane structure exists to keep the JS module graph from leaking Tailwind CSS
// into Starlight chunks (see src/styles/README.md "Starlight Docs Isolation").

// Shared (safe on either side)
export {
  stripTrailingSlash,
  addTrailingSlash,
  isFilePath,
  joinPagePath,
  trimSlashes,
  ensureLeadingSlash,
  hasUrlScheme,
  ensureAbsoluteUrl,
  isSafeMarkdownHref,
  safeAbsoluteHref,
  isExternalHref,
  getHostname,
  getSocialIconName,
  getSocialPlatformName,
  FALLBACK_SOCIAL_ICON,
  type SocialIconName
} from './shared/url'
export { tryCatch, tryCatchAsync } from './shared/tryCatch'
export { collectResults } from './shared/collectResults'
export { foldSearchText } from './shared/foldSearchText'
export { capitalize } from './shared/text'
export { formatDocumentTitle } from './shared/documentTitle'
export { twMerge } from './shared/twMerge'
export { contentLangAttr } from './shared/contentLang'
export { getVisiblePages } from './shared/pagination'
export {
  parseRedirectConfig,
  redirectTargetPath,
  toAstroRedirects
} from './shared/redirects'
export {
  TABLE_SCROLL_CLASS,
  wrapScrollableTables
} from './shared/wrapScrollableTables'
export {
  parseStatNumber,
  formatStatNumber,
  buildNumberTileAriaLabel
} from './shared/parseStatNumber'
export {
  MAX_IMAGE_BYTES,
  MAX_IMAGE_SIZE_LABEL,
  formatFileSize,
  imageOverSizeLimitError,
  imageSizeLimitError,
  isImageOverSizeLimit
} from './shared/uploadLimits'
export {
  constraintErrorKind,
  emailConstraintErrorKind,
  isValidEmailAddress,
  type ConstraintErrorKind
} from './shared/formConstraints'
// formFieldValidation is DOM-only (client <script> tags), not exported here:
// importing @/utils from a client script pulls in astro:content-dependent
// main-lane modules and breaks the browser bundle. Import the subpath
// directly (@/utils/shared/formFieldValidation) as ContactPage/SubscribePage do.

// Main site: URL & routing
export {
  type RouteCollection,
  HOME_CONTENT_SLUG,
  HACKATHON_HOME_SLUG,
  GRANT_OVERVIEW_PRIMARY_SLUG,
  GRANT_GRANTEE_DIRECTORY_SLUG,
  GRANT_GRANTEES_SLUG,
  PODCAST_PAGE_SLUG,
  ROUTE_BASES,
  grantOverviewRouteParam,
  grantOverviewHubPath,
  grantGranteeDirectoryPath,
  granteeBasePath,
  normalizeBasePath,
  localizeRoute
} from './main/routes'
export { routeContextFromPathname } from './main/routeContext'
export { default as stripPagination } from './main/stripPagination'

// Main site: Internationalisation
export {
  type Locale,
  type UiKey,
  locales,
  defaultLocale,
  switcherLocales,
  useTranslations
} from './main/i18'
export {
  translatePath,
  COLLECTION_INDEX_SLUG,
  buildRoutePath,
  getBlogPostPath
} from './main/translatePath'
export {
  getAlternateLocale,
  getAlternateLocaleHref,
  getLanguageSwitcherHrefs
} from './main/languageSwitcherHrefs'
export { buildMap } from './main/translationMap'
export { translationMap } from './main/translationMapData'

// Main site: Data fetching
export { getNavigation, isDirectNavLink } from './main/navigation'
export { fetchStrapi, type StrapiResponse } from './main/fetchStrapi'
export { applyPreviewNoStore } from './main/cache'
export { logPreviewFetchError } from './main/previewLog'

// Main site: Static paths
export { CONTENT, CONTENT_ROOT } from './main/contentCollections'
export {
  type CollectionType,
  type SiteSection,
  /** @deprecated Use {@link SiteSection} instead — kept for existing imports. */
  type ProfileSection,
  getLocalizedPaths,
  getCrossSectionPaths
} from './main/static-paths'
export {
  type BreadcrumbItem,
  buildHomeBreadcrumb,
  buildSummitListingBreadcrumbs,
  buildSummitYearBreadcrumbs,
  type SummitListingCrumbs,
  buildSectionEntryBreadcrumbs
} from './main/breadcrumbs'
export { getSectionPageLayout } from './main/sectionLayout'
export {
  type TermTaxonomy,
  type TaxonomyCollection,
  getTaxonomy,
  getTermSlug,
  getTermUrl,
  translateTerm,
  paginateAllPosts,
  paginatePostsByTerm,
  ALL_TERM_SLUG,
  CATEGORY_SEGMENT
} from './main/tagFilter'
export {
  FEATURED_POST_LIMIT,
  TECH_BLOG_FALLBACK_THUMBNAIL,
  byPublishDateDesc,
  getFeaturedPosts,
  getBlogThumbnail,
  getReadingTime,
  resolveRelatedPosts,
  sortByPublishDateDesc
} from './main/blog'
// The single gated reader every page collection access goes through — see
// gatedCollection.ts. Like blogSearch below, both import astro:content at
// module scope, so they must not be pulled into a client bundle.
export { getGatedCollection } from './main/gatedCollection'
export { getBlogPosts } from './main/blogPosts'
export {
  PODCAST_PAGE_SIZE,
  type PodcastPageData,
  paginatePodcastEpisodes,
  paginatePodcastEpisodesByTerm
} from './main/podcastPagination'
export { getBlogSearchIndex, type BlogSearchEntry } from './main/blogSearch'
export {
  BLOG_RSS_PATH,
  BLOG_RSS_TITLE,
  getBlogRssFeed,
  toBlogRssItem
} from './main/blogRss'

// Main site: Publish gate (future-dated and draft content is hidden on production only)
export {
  hideDrafts,
  hideFuturePosts,
  isProductionDeploy,
  isDraft,
  isPublishedAt,
  productionDeploy,
  resolveGateNow,
  shouldHideDrafts,
  shouldHideFuturePosts
} from './main/publishGate'

// From blogSearchFilters, not blogSearch: blogSearch.ts imports astro:content
// (via getCollection) at module scope, so re-exporting these two through it
// would pull that server-only dependency into any client bundle that imports
// them from the @/utils barrel.
export {
  matchesBlogSearch,
  filterBlogPosts,
  type BlogSearchFilters
} from './main/blogSearchFilters'
export {
  ALL_GRANTEE_YEAR_SLUG,
  GRANTEE_TAG_PREFIX,
  getGranteeFilterUrl,
  isGranteeYearSlug,
  matchesGranteeFilters,
  filterGrantees,
  type FilterableGrantee,
  type FilterableGranteeProject,
  type GranteeFilters
} from './main/granteeFilters'
export {
  compareByStartMonth,
  parseGranteeRecords,
  normalizeCountry,
  formatBudgetAmount,
  formatStartMonth,
  formatGrantPeriod,
  type GranteeProject
} from './main/grantee'
export {
  GRANTEE_PAGE_SIZE,
  buildGranteeDirectory,
  getGranteeListingData,
  getGranteeSearchIndex,
  paginateGranteesByYear,
  paginateGranteesByTag,
  paginateGranteesByYearAndTag,
  uniqueFilterOptions,
  type GranteeDirectoryEntry,
  type GranteeDirectoryProject,
  type GranteeDirectorySources,
  type GranteeFilterOption,
  type GranteeListingData,
  type GranteeReportLink,
  type GranteeSearchEntry,
  type GranteeSearchProject
} from './main/granteeDirectory'
export {
  formatAirtableDay,
  parseGranteeDataLastUpdated
} from './main/granteeDataUpdated'
export {
  formatReportMonth,
  getGrantReportRoutes,
  grantReportLabel,
  grantReportPath,
  grantReportSegment,
  listGrantReports,
  reportOrdinal,
  parseGrantReports,
  readGranteeNames,
  type GrantFacts,
  type GrantReportListItem,
  type GrantReportPageProps,
  type GrantReportRoute,
  type GrantReportSources
} from './main/grantReports'
export {
  buildGrantReportLinks,
  parseLegacyGrantReports,
  type GrantReportLink,
  type GrantReportLinkSources
} from './main/grantReportLinks'
// Listed for the catalog only. scripts/import-airtable.ts imports the module
// directly, because tsx can't load this barrel's astro:content chains.
export {
  GRANTEE_FIELDS,
  checkGranteeFieldsPresent,
  buildContactNameMap,
  filterPublishedRecords,
  findRenamedFields,
  isRawTableRecord,
  listUnrenderedViewFields,
  selectPublishedGranteeFields,
  toGranteeRecord,
  toGranteeRecords,
  type GranteeFieldName
} from './main/airtableRecords'
export {
  ALLOWED_IMAGE_TYPES,
  MAX_SOURCE_IMAGE_BYTES,
  describeValue,
  formatProblems,
  isIsoDate,
  isRecordId,
  isRecordLike,
  isStringArray,
  nonBlankString,
  partitionRecordResults,
  readImageField,
  recordProblemsError
} from './main/airtableFieldValues'
export {
  LIVE_STATUS,
  PUBLICATION_STATUS_FIELD_ID,
  REPORT_FIELDS,
  findHiddenReportFields,
  isLiveReport,
  keepReportsOfPublishedGrants,
  linkReportsToGrantees,
  reportFieldIdsToFetch,
  toGrantReport,
  toGrantReports
} from './main/airtableReports'
export {
  LEGACY_REPORT_FIELDS,
  findHiddenLegacyReportFields,
  legacyReportFieldIdsToFetch,
  toLegacyGrantReport,
  toLegacyGrantReports,
  type LegacyReportsResult
} from './main/airtableLegacyReports'
export {
  GRANTEE_TYPES,
  PROFILE_FIELDS,
  SLUG_PATTERN,
  findHiddenProfileFields,
  keepPublishedGrantees,
  profileFieldIdsToFetch,
  toGranteeProfile,
  toGranteeProfiles
} from './main/airtableProfiles'
// Not exported: ./main/syncedImages imports sharp, a native module that must
// never reach the site bundle through this barrel. The sync script and the
// tests import it directly. It holds normalizeSyncedImage, syncedImagePath,
// findOrphanImagePaths, readStoredImageSize and the image folder constants.

// Main site: Text
export { generateSlug } from './main/slug'
export { truncateText } from './main/text'
export {
  parseMarkdown,
  parseMarkdownBelowHeading,
  parseMarkdownInline
} from './main/mdx'
export { getTableScrollAriaLabel } from './main/getTableScrollAriaLabel'
export {
  createDisplayPlainText,
  createExcerpt,
  createSearchPlainText
} from './main/create-excerpt'
export {
  hasReportIntro,
  getReportNavSections,
  type ReportNavSection
} from './main/reportSections'

// Main site: Formatting
export {
  formatDate,
  formatSessionDate,
  formatSessionTime,
  getDurationInMinutes
} from './main/time'

// Main site: Media & UI
export { detectVideoProvider } from './main/video'
export { getHeroSectionStyle } from './main/heroSectionStyle'
export {
  resolveCtaLink,
  resolveDownloadName,
  type CtaIconName,
  type CtaLinkInput,
  type ResolvedCtaLink
} from './main/cta'
export { isFundraiseUpElementHref } from './main/fundraiseUp'
export {
  blockIntroA11y,
  blockIntroLabel,
  type BlockIntroA11y,
  normalizeBlockIntro,
  type NormalizedBlockIntro
} from './main/blockIntro'
export {
  SELF_SPACED_BLOCKS,
  getPreviewBlockGapClass
} from './main/dynamicZoneSpacing'
export {
  TIMELINE_ACCENT_COUNT,
  TIMELINE_DOT_CLASS,
  timelineAccentIndex,
  timelineEventOffsets,
  resolveTimelineSections
} from './main/timeline'

// Main site: Summit
export { sessionizeApiMap, YEARS, currentSummitYear } from './main/sessionize'
export {
  getSpeakers,
  getTalks,
  getTalkPreviews
} from './main/extractSessionize'
export {
  getTranslation,
  paginateSummitTalks,
  paginateSummitSpeakers,
  getSpeakerPages,
  getSessionPages
} from './main/summit-talks-speakers'
export { resolveSummitHome, type SummitHomeResolution } from './main/summitHome'
export { summitBaseHref, summitYearHref } from './main/summitRoutes'
export {
  parseSessionLanguages,
  translateSessionLanguage
} from './main/sessionLanguages'

// Main site: Images
export {
  getOptimizedImage,
  resolveOptimizedImage,
  buildImageSrcset,
  hasOptimizedVariants,
  isOptimizableSource,
  encodeImageUrlPath,
  hasOptimizableRasterExtension,
  sanitizeBlurPlaceholder,
  withIntrinsicWidthRung,
  AVATAR_CDN_WIDTHS,
  IMAGE_URL_PATHS,
  TARGET_WIDTHS,
  pathToSegments,
  type OptimizedImage
} from './main/images'
export {
  getHomepageHeroPictureConfig,
  HERO_LCP_IMAGE_WIDTH,
  HERO_LCP_IMAGE_HEIGHT,
  HERO_STANDARD_BLUR,
  HACKATHON_HERO_SIZES,
  HOMEPAGE_HERO_TABLET_MIN,
  PAGE_HERO_MOBILE_MEDIA,
  PAGE_HERO_DESKTOP_MEDIA
} from './main/homepageHeroImage'
export {
  renderOptimizedImageHtml,
  type RichTextImage
} from './main/richTextImage'
export {
  getHomepageHeroPreloadLinks,
  getPageHeroPreloadLinks,
  resolveHeroLcpPreloadLinks,
  type HeroLcpPreloadConfig,
  type ImagePreloadLink,
  type PageHeroPreloadOptions
} from './main/heroLcpPreload'
export {
  NETLIFY_IMAGE_ENDPOINT,
  buildImageCdnUrl,
  buildImageCdnVariants,
  imageCdnEnabled,
  isImageCdnEnabled,
  type ImageCdnFormat
} from './main/imageCdn'

// Main site: Profiles
export {
  toProfileData,
  getProfileColorIndex,
  getProfileColorIndexMap
} from './main/profiles'

// Main site: Analytics
export {
  type UmamiLabel,
  type UmamiAttrs,
  type UmamiSection,
  type UmamiDestinationSection,
  type UmamiTrackAttrs,
  type BuildUmamiAttrsInput,
  buildDeferredUmamiAttrs,
  buildUmamiAttrs,
  buildSubmenuToggleUmamiAttrs,
  buildSessionCardUmamiAttrs,
  buildNavLinkUmamiAttrs,
  buildNavCtaUmamiAttrs,
  buildSectionNavLinkUmamiAttrs,
  escapeHtml,
  isSiteHostname,
  stripKnownOrigin,
  umamiAttrsToHtml
} from './main/umami'

// Main site: Links
export {
  type NewTabLinkAttrs,
  type NewTabLinkHtml,
  NEW_TAB_LINK_ATTRS,
  buildNewTabLinkHtml,
  getNewTabLinkAttrs,
  getOpensNewTabLabel
} from './main/newTabLinks'

// Main site: SEO
export {
  buildCanonicalMeta,
  type CanonicalMeta,
  type HreflangMeta
} from './main/seoMeta'
export {
  isDemoPathSlug,
  isDemoPathname,
  isExcludedFromSitemap,
  isPreviewPathname
} from './shared/demoPaths'

// Main site: Footer
export {
  socialLinks,
  type SocialLink,
  getFooterOnlyColumn
} from './main/footer'

// Main site: Roadmap (developers tech roadmap timeline)
export {
  createPositioner,
  type TimelinePositioner
} from './main/roadmap/timeline'
export {
  monthStart,
  monthEnd,
  computeDateRange,
  roadmapWindow,
  projectOverlapsWindow,
  clampRangeToWindow
} from './main/roadmap/dateRange'
export {
  buildMonths,
  buildQuarterHeaders,
  type MonthEntry,
  type QuarterHeader
} from './main/roadmap/grid'
export { buildGridItems, type GridItem } from './main/roadmap/grouping'
export {
  computeProjectBarProps,
  type ProjectBarProps
} from './main/roadmap/projectBar'
export { resolveIcon } from './main/roadmap/icons'
export { loadDevSnapshot } from './main/roadmap/devSnapshot'
