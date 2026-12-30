// Error handling
export { tryCatch, tryCatchAsync } from './tryCatch'

// Shared content-type shapes
export {
  type AuthorBio,
  BLOCK_INTRO_FIELDS,
  type BlockIntroField,
  type BlockIntroInput,
  type SerializedBlockIntro
} from './contentTypes'

// Code block
export { CODE_BLOCK_LANGUAGES, type CodeBlockLanguage } from './codeBlock'

// Upload limits (image half mirrored in src/utils/shared/uploadLimits.ts)
export {
  MAX_IMAGE_BYTES,
  MAX_IMAGE_SIZE_LABEL,
  MAX_MEDIA_BYTES,
  MAX_MEDIA_SIZE_LABEL,
  IMAGE_EXTENSIONS,
  formatFileSize,
  imageOverSizeLimitError,
  imageSizeLimitError,
  isImageOverSizeLimit,
  isImagePath,
  isMediaOverSizeLimit,
  mediaSizeLimitError
} from './uploadLimits'

// API token authorization (routes registered outside Strapi's middleware)
export {
  CONTENT_API_TOKEN_SERVICE,
  extractBearerToken,
  isFullAccessApiToken
} from './apiTokenAuth'

// Disk → Media Library seeding (bootstrap + sync:images)
export { SEED_MIME_BY_EXT, SEEDABLE_EXTENSIONS } from './seedMedia'

// Upload validation
export {
  findUndeletableUploads,
  isLocalImagePath,
  resolveDeletableUploadPath,
  REPO_IMAGE_URL_PREFIX,
  resolvePublicImagePath,
  UPLOAD_URL_PREFIX,
  validateImageFileSize,
  validateLocalImageUrl
} from './uploadValidation'

// Hero/feature image blur placeholder (LQIP) generation
export { generateBlurPlaceholder } from './imageBlurPlaceholder'

// Paths & configuration
export {
  getProjectRoot,
  getDatabaseFilePath,
  assertRunFromCms,
  PATHS,
  getContentPath,
  getConfigPath
} from './paths'
export {
  FOUNDATION_PAGE_CONTENT_POPULATE,
  BLOG_CONTENT_POPULATE,
  PROFILE_PAGE_CONTENT_POPULATE,
  GRANT_PAGE_CONTENT_POPULATE,
  GRANT_OVERVIEW_PAGE_CONTENT_POPULATE,
  REPORT_CONTENT_POPULATE,
  HACKATHON_PAGE_CONTENT_POPULATE,
  PODCAST_PAGE_CONTENT_POPULATE
} from './contentPopulate'

// Locales
export { defaultLang, LOCALES, localeName } from './locales'

// MDX filename derivation (lifecycles + scripts/check-mdx-filenames.ts).
// The slug helpers behind these stay internal to mdxFilenames.ts, so a caller
// cannot rebuild a filename by hand and drift from the rule.
export {
  mdxSubpath,
  mdxRelativePath,
  type MdxNamingRule,
  type MdxNameFields
} from './mdxFilenames'

// Naming rule per exported content collection
export {
  CONTENT_COLLECTIONS,
  CONTENT_COLLECTION_NAMING_RULES,
  type ContentCollection
} from './contentCollections'

// MDX generation
export {
  type Hero,
  type HeroCta,
  heroFrontmatter,
  getPreservedFields,
  draftFrontmatter,
  resolveDraft,
  MATTER_STRINGIFY_OPTIONS,
  yamlSingleQuoteScalar,
  yamlLiteralBlockScalar,
  getImageUrl,
  hasMediaValue,
  htmlToMarkdown,
  looksLikeHtmlField,
  INLINE_BREAK_TAG,
  ckeditorFieldToCompiledMarkdown,
  ckeditorFieldToParsedMarkdown,
  formatBlockquote,
  trimTrailingNewlines,
  trimTrailingNewlinesDeep,
  VERBATIM_BLOCK_COMPONENTS,
  trimTrailingLineBreaks,
  isBlankRichText,
  plainTextFieldToMarkdown,
  uidToLogLabel
} from './mdx'
export {
  validateNoNestedJsx,
  validateGrantPageFaqSection,
  validateFaqCtaFields,
  type FaqCtaFields,
  validateFaqSections,
  validateGrantPagePrimaryCta,
  validateGrantInfoCards,
  validateReportDate,
  validateReportContent,
  validateAuthorBio,
  validateProfileCta,
  validateCtaStrip,
  validateHeroFields,
  validatePodcastPageFields,
  validateBlogFields,
  validateNavigationLabels,
  validateCardGridVariantsForContentType,
  validatePathSlugFormat,
  validatePathSlugOnSave,
  type PathSlugSaveRules,
  toValidationError,
  mergeValidationErrors,
  SerializerFieldError,
  type FieldError
} from './contentValidation'
export { relatedArticleSlugError } from './relatedArticleSlug'
export {
  isPathSlugChanged,
  pathSlugChangeNotice,
  pathSlugOnBlur,
  visiblePathSlugError
} from './pathSlugField'

// Section-relative pathSlug uniqueness (cross-section content types)
export {
  validateSectionScopedSlug,
  validateUniqueSlug,
  validateSlugFreeInOtherCollection,
  type SectionScopedSlugFinder,
  type SectionScopedSlugCheck,
  type CrossCollectionSlugCheck
} from './sectionScopedSlug'

// One pathSlug for every locale of a document (ADR-004)
export {
  createPathSlugLocaleSync,
  isEnglishFollowUpPending,
  isLocaleSlugFollowUp,
  planLocaleSlugs,
  runAsLocaleSlugFollowUp,
  type LocaleSlug,
  type LocaleSlugWrite,
  type PathSlugLocaleSyncDeps
} from './pathSlugLocaleSync'

// Admin UID helpers for slugs stored as /slug/
export {
  nextFreeSlashedSlug,
  patchUidServiceForSlashedSlugs,
  type UidDocuments,
  type UidService
} from './slashedSlugUid'

// Redirects (editor-owned literal redirects → src/config/redirects.json)
export {
  REDIRECT_CATEGORIES,
  REDIRECT_TYPE_STATUS,
  type RedirectCategory,
  type RedirectType,
  type RedirectStatus,
  type RedirectEntry,
  type RedirectRule,
  type RedirectConfig,
  type RedirectFinder,
  type RedirectLinkCheck,
  normalizeRedirectSource,
  redirectSourceKey,
  normalizeRedirectInput,
  isRedirectEnabled,
  redirectDeleteError,
  findOrphanedRedirects,
  validateRedirectInput,
  validateRedirectLinks,
  validateAndSaveRedirect,
  type RedirectWrite,
  serializeRedirectConfig,
  redirectConfigToEntries,
  parseRedirectConfigFile,
  findRedirectChains
} from './redirects'

// Card grid variants (serializers, sync handlers, admin picker)
export {
  CARD_GRID_COLUMNS,
  CARD_GRID_VARIANT_DEFINITIONS,
  CARD_GRID_VARIANTS,
  CARD_GRID_VARIANT_LABELS,
  CARD_GRID_VARIANT_FIELDS,
  CARD_GRID_FIELD_LABELS,
  CARD_GRID_VARIANT_COMPONENTS,
  CARD_GRID_VARIANT_CHILDREN,
  CARD_GRID_VARIANT_LIST_LABEL,
  CARD_GRID_ALLOWED_VARIANTS_BY_UID,
  getAllowedCardGridVariants,
  formatCardGridVariantList,
  isCardGridVariantAllowed,
  type CardGridColumns,
  type CardGridVariant,
  type CardGridCardsField,
  type CardGridSecondaryCta,
  type CardGridCard
} from './cardGrid'
export {
  CTA_BUTTON_STYLES,
  MIN_CTA_BUTTONS,
  MAX_CTA_BUTTONS,
  isCtaButtonStyle,
  hasConflictingCtaFlags,
  validateCtaButtonCount,
  validateCtaButtonStyles,
  validateCtaButtonComposition,
  type CtaButtonStyle,
  type CtaButtonEntry,
  type CtaButtonsRuleError
} from './ctaButtons'
export {
  CTA_STRIP_COLORS,
  isCtaStripColor,
  ctaStripColorPayload,
  ctaStripColorMdxFields,
  type CtaStripColor
} from './ctaStrip'
export {
  MIN_TIMELINE_SECTIONS,
  MIN_TIMELINE_EVENTS,
  validateTimelineSections,
  normalizeTimelineSections,
  TimelineFieldError,
  type TimelineEvent,
  type TimelineSection
} from './timeline'
export {
  deleteLocaleMdxFiles,
  removeLocalizesFromLocaleFiles
} from './localeMdxUtils'

// Block intro (serializers, sync handlers)
export { normalizeBlockIntroForMdx, serializeIntroProp } from './blockIntro'

// Report text types (serializers, sync handlers)
export {
  REPORT_TEXT_TYPES,
  isReportTextType,
  type ReportTextType
} from './reportText'

// Block serialization (dynamic-zone content -> MDX)
export { serializeContent, validateContentBlocks } from '../serializers/blocks'

// Slack alerts for git sync failures
export {
  type GitSyncAlert,
  type NotifyGitSync,
  type SlackNotifierDeps,
  type SlackMessageInput,
  type FetchLike,
  getSlackWebhookUrl,
  isSlackAlertingConfigured,
  redactSecrets,
  truncateDetail,
  buildSlackPayload,
  createSlackGitSyncNotifier,
  notifyGitSyncToSlack
} from './slackNotify'

// Git sync after publish
export {
  type SyncContext,
  type GitSyncResult,
  type GitSyncSkipReason,
  type GitSyncDeps,
  type GitExec,
  type DebouncedGitSync,
  GitCommandError,
  defaultGitSyncDeps,
  createExecInRepo,
  isGitSyncDisabled,
  getTargetRepoRoot,
  validateGitSyncRepoOnStartup,
  runGitSync,
  createDebouncedGitSync,
  scheduleGitSync,
  settledGitSync,
  gitCommitAndPush,
  withGitSyncLock
} from './gitSync'
export { type AsyncLock, createAsyncLock } from './asyncLock'

// Lifecycle factories
export {
  type PageData,
  type PageLifecycleConfig,
  type StrapiDocumentServiceUpdateWhere,
  shouldSkipMdxExport,
  isCodeSyncRequest,
  getAdminAuthor,
  resolvePageFilepath,
  generateMDX,
  createPageLifecycle,
  readLocaleFromUpdateEvent,
  resolveUpdateTarget,
  type UpdateTarget
} from './pageLifecycle'
export {
  createBlogLifecycle,
  findMovedBlogFiles,
  generateBlogMDX,
  resolveBlogEnglishSlug,
  resolveBlogMdxFilename,
  stampBlogLocale,
  type BlogFilepaths
} from './blogLifecycle'
export {
  type ProfileMdxCta,
  type ProfileMdxInput,
  generateProfileMdx
} from './profileMdx'
export { type FaqMdxInput, generateFaqMdx } from './faqMdx'
export {
  type PodcastPageInput,
  type PodcastPageCtaStrip,
  type PodcastPageTitleCard,
  type PodcastPageTitleCardGrid,
  type PodcastPageItem,
  generatePodcastPageMdx
} from './podcastPageMdx'
export {
  type ReportMdxDate,
  type ReportMdxInput,
  generateReportMdx
} from './reportMdx'
export {
  type FlatContentLifecycleConfig,
  type FlatLocaleMdxLifecycleConfig,
  createFlatLocaleMdxLifecycle
} from './flatContentLifecycle'
export {
  type MenuItem,
  type MenuSubGroup,
  type MenuGroup,
  type NavigationLifecycleConfig,
  createNavigationLifecycle,
  normalizeNavigationInput
} from './navigationLifecycle'
export { createRedirectsLifecycle } from './redirectsLifecycle'

// Admin session lifespans + expiry countdown (shared with config/admin.ts;
// admin-panel code imports this module directly, never through this barrel)
export {
  IDLE_SESSION_LIFESPAN_SECONDS,
  IDLE_REFRESH_TOKEN_LIFESPAN_SECONDS,
  MAX_SESSION_LIFESPAN_SECONDS,
  SESSION_WARNING_THRESHOLD_MS,
  SESSION_CRITICAL_THRESHOLD_MS,
  type SessionPhase,
  type AccessTokenPayload,
  type TokenStorageState,
  decodeAccessTokenPayload,
  resolveLatestIatSeconds,
  resolveIdleLifespanSeconds,
  getSessionDeadlineMs,
  getSessionPhase,
  getTickIntervalMs,
  formatCountdown
} from './adminSession'

// Admin notice precedence + route-wrap guard (admin panel imports these
// modules directly)
export {
  type AdminNotice,
  DISABLE_NOTICES_ENV_VAR,
  areAdminNoticesDisabled,
  resolveAdminNotice,
  shouldShowSessionDialog
} from './adminNotice'
export {
  NOTICES_ROUTE_ID,
  type AdminRouteShape,
  type AdminRouteWrapDecision,
  decideAdminRouteWrap
} from './adminRoutes'

// Admin nav link to this environment's website (admin panel imports this
// module directly)
export { resolveWebsiteLink } from './websiteLink'

// Server-status notice: browser-safe state machine (admin panel imports this
// module directly) and the node-only endpoint half
export {
  SERVER_STATUS_PATH,
  UNREACHABLE_FAILURE_THRESHOLD,
  type ServerStatusPayload,
  type ServerReachability,
  type ServerNotice,
  type ServerStatusState,
  type ServerStatusEvent,
  createInitialServerStatusState,
  parseServerStatusPayload,
  nextServerStatus,
  getServerNotice,
  getPollDelayMs
} from './serverStatus'
export {
  DEV_BUILD_ID,
  type ServerStatusContext,
  resolveAdminIndexHtmlPath,
  readAdminBuildId,
  createServerStatusHandler
} from './serverStatusEndpoint'

// Relative link / path-segment slash normalization
export {
  bareSlug,
  isSameSlug,
  slugVariants,
  toSlashedPath,
  toSlashedSlug,
  toCanonicalPathSlug,
  pathSlugFormatError,
  isPathSlugFormatMessage,
  isRelatedArticleSlug,
  mapOutsideMarkdownCode,
  slashInternalMarkdownLinks,
  stripUploadOrigin,
  stripSiteOriginsInText,
  stripUploadOriginsInText,
  toStoredHref,
  toStoredUrl
} from './relativeLinks'
export {
  normalizeRelativeLinksInDocumentData,
  type GetModel
} from './documentLinks'
export {
  validateRequiredTextInDocumentData,
  BLANK_REQUIRED_TEXT_MESSAGE
} from './requiredText'
