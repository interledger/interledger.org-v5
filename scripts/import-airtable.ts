import 'dotenv/config'
import path from 'node:path'
import fs from 'fs/promises'
import { appendFileSync } from 'fs'
import * as prettier from 'prettier'
import type {
  GrantReport,
  GranteeProfile,
  LegacyGrantReport,
  ParsedGrantReport,
  ParsedGranteeProfile,
  SyncedImage,
  SyncedImageSource,
  TableMeta,
  UnlinkedGrantReport,
  Table,
  TableRecord,
  RawTableRecord
} from '@/types/airtable'
// Direct path, not the @/utils barrel: the barrel pulls in astro:content chains a tsx script can't load.
import {
  GRANTEE_FIELDS,
  type GranteeFieldName,
  checkGranteeFieldsPresent,
  buildContactNameMap,
  filterPublishedRecords,
  findRenamedFields,
  isRawTableRecord,
  listUnrenderedViewFields,
  selectPublishedGranteeFields,
  toGranteeRecords
} from '../src/utils/main/airtableRecords'
import {
  MAX_SOURCE_IMAGE_BYTES,
  formatProblems
} from '../src/utils/main/airtableFieldValues'
import { collectResults } from '../src/utils/shared/collectResults'
import { tryCatchAsync } from '../src/utils/shared/tryCatch'
import {
  findHiddenProfileFields,
  keepPublishedGrantees,
  profileFieldIdsToFetch,
  toGranteeProfiles
} from '../src/utils/main/airtableProfiles'
import {
  findHiddenReportFields,
  keepReportsOfPublishedGrants,
  linkReportsToGrantees,
  reportFieldIdsToFetch,
  toGrantReports
} from '../src/utils/main/airtableReports'
import {
  findHiddenLegacyReportFields,
  legacyReportFieldIdsToFetch,
  toLegacyGrantReports
} from '../src/utils/main/airtableLegacyReports'
import {
  MAX_LOGO_EDGE,
  MAX_REPORT_IMAGE_EDGE,
  PROFILE_IMAGES_DIR,
  REPORT_IMAGES_DIR,
  findOrphanImagePaths,
  normalizeSyncedImage,
  readStoredImageSize,
  syncedImagePath
} from '../src/utils/main/syncedImages'
import { lastUpdatedJson } from '../src/utils/main/granteeDataUpdated'

const BASE_ID = 'appP2zUc6VKh79IBD' // Grantee Manager - working
const PROJECTS_TABLE_ID = 'tbliw87UgsAYRAexr' // Projects
// Projects - PUBLIC - LIVE ON WEBSITE: the published grants and the public
// columns only (Jeremiah, PRO-371). The sync still filters on Published on
// Website, so a view that lets other rows through cannot publish them.
const VIEW_ID = 'viwib6oaE7FpfCpOO'
const CONTACTS_TABLE_ID = 'tbliIEy9J06bTV8Su' // Contacts
const PUBLISHED_ON_WEBSITE_FIELD_ID = 'fldI1myVN2uQs6Lqz' // Published on Website field in Projects table
const PUBLISHED_REPORTS_TABLE_ID = 'tblHfL0Eh1KOSX98h' // Published Reports
const REPORTS_VIEW_ID = 'viwjgguk3rv8SYZpQ' // PUBLIC - LIVE on WEBSITE
const GRANTEES_TABLE_ID = 'tblfIGFjK88ZmLxNI' // Grantees
const GRANTEES_VIEW_ID = 'viwE0ixrnaCsXt5X0' // Grid view: every field is public (PRO-371)
const SUBMITTED_REPORTS_TABLE_ID = 'tblrHejb5zgUggFm2' // Submitted Reports
// Submitted Reports - PUBLIC - LIVE ON WEBSITE: the legacy report links
// (INTORG-1423, Jeremiah in PRO-371). The rest of that table is private.
const LEGACY_REPORTS_VIEW_ID = 'viwUz24vteQsjPz6N'

const PUBLIC_DIR = path.resolve('./public')
const GRANTEE_JSON_FILE = 'grantee-data.json'
const GRANT_REPORTS_JSON_FILE = 'grant-reports.json'
const GRANTEE_PROFILES_JSON_FILE = 'grantee-profiles.json'
const LEGACY_REPORTS_JSON_FILE = 'legacy-grant-reports.json'
const LAST_UPDATED_JSON_FILE = 'last-updated.json'
const AIRTABLE_DATA_DIR = path.resolve('./src/data/airtable')

// Where each kind of synced image goes, and how large it may be.
interface ImageTarget {
  dir: string
  maxEdge: number
}
const REPORT_IMAGES: ImageTarget = {
  dir: REPORT_IMAGES_DIR,
  maxEdge: MAX_REPORT_IMAGE_EDGE
}
const PROFILE_LOGOS: ImageTarget = {
  dir: PROFILE_IMAGES_DIR,
  maxEdge: MAX_LOGO_EDGE
}

// Every Projects column the sync can read, checked against the metadata. Which
// grantee columns are fetched depends on the view (see
// selectPublishedGranteeFields); the publish flag always is.
const READ_FIELDS: { name: string; id: string }[] = [
  ...Object.entries(GRANTEE_FIELDS).map(([name, { id }]) => ({ name, id })),
  { name: 'Published on Website', id: PUBLISHED_ON_WEBSITE_FIELD_ID }
]

function findById<T extends { id: string }>(
  items: T[],
  id: string,
  what: string
): T {
  const found = items.find((item) => item.id === id)
  if (!found) {
    throw new Error(`${what} with ID '${id}' not found in Airtable metadata`)
  }
  return found
}

// Returns true when the file content changed.
async function writeAirtableJson(
  data: TableRecord[] | GrantReport[] | GranteeProfile[] | LegacyGrantReport[],
  fileName: string
): Promise<boolean> {
  await fs.mkdir(AIRTABLE_DATA_DIR, { recursive: true })
  const filePath = path.join(AIRTABLE_DATA_DIR, fileName)

  // The four files are committed, and `pnpm run lint` runs `prettier --check` over them.
  // Prettier collapses short arrays that JSON.stringify always expands, so writing raw
  // stringify output would fail lint and bury every real change under thousands of lines
  // of formatting churn. Formatting here keeps a local run and the automated sync in
  // .github/workflows/sync-airtable.yml byte-identical.
  const config = await prettier.resolveConfig(filePath)
  const formatted = await prettier.format(JSON.stringify(data, null, 2), {
    ...config,
    // .prettierrc's plugin list exists for .astro files only; loading it to format JSON
    // costs resolution work for identical output.
    plugins: [],
    filepath: filePath
  })

  const previous = await fs.readFile(filePath, 'utf8').catch(() => null)
  if (previous === formatted) return false
  await fs.writeFile(filePath, formatted)
  console.log(`✅ Saved Airtable data JSON: ${filePath}`)
  return true
}

// The directory shows this day as "Last updated" (INTORG-1463). It moves only
// when the published data changed, so an old date tells Programs that the data
// review has stalled. Every image path is in the JSON, so a changed image
// changes the JSON too.
async function writeLastUpdated(): Promise<void> {
  const filePath = path.join(AIRTABLE_DATA_DIR, LAST_UPDATED_JSON_FILE)
  await fs.writeFile(filePath, lastUpdatedJson(new Date()))
  console.log(`✅ Saved the last updated date: ${filePath}`)
}

function throwUnexpectedShape(): never {
  throw new Error(
    `Unexpected response shape from Airtable: page.records is not RawTableRecord[]`
  )
}

async function fetchAllRecords(
  tableId:
    | typeof CONTACTS_TABLE_ID
    | typeof PROJECTS_TABLE_ID
    | typeof PUBLISHED_REPORTS_TABLE_ID
    | typeof GRANTEES_TABLE_ID
    | typeof SUBMITTED_REPORTS_TABLE_ID,
  params: URLSearchParams,
  apiToken: string
): Promise<RawTableRecord[]> {
  const records: RawTableRecord[] = []
  let offset: string | undefined
  // Keyed by field ID, so a column rename in Airtable changes nothing here.
  params.set('returnFieldsByFieldId', 'true')

  do {
    if (offset) params.set('offset', offset)
    const url = `https://api.airtable.com/v0/${BASE_ID}/${tableId}?${params}`
    const response = await fetch(url, {
      headers: { Authorization: `Bearer ${apiToken}` }
    })

    if (!response.ok) {
      throw new Error(
        `Failed to fetch Airtable data; Status: ${response.status} ${response.statusText}`
      )
    }

    const page = await response.json()
    if (!Array.isArray(page.records)) throwUnexpectedShape()
    if (!page.records.every(isRawTableRecord)) throwUnexpectedShape()
    records.push(...page.records)
    offset = page.offset
  } while (offset)

  return records
}

async function mapContactIdsToNames(contactsTable: Table, apiToken: string) {
  const primaryFieldId = contactsTable.primaryFieldId
  const params = new URLSearchParams()
  params.set('fields[]', primaryFieldId)
  const contactRecords = await fetchAllRecords(
    CONTACTS_TABLE_ID,
    params,
    apiToken
  )

  return buildContactNameMap(contactRecords, primaryFieldId)
}

async function fetchGranteeRecords(
  publishedFields: GranteeFieldName[],
  apiToken: string
) {
  // view = row filter and sort (Airtable view's filters apply server-side)
  // fields[] = column filter (the published columns, plus the publish flag to filter on)
  const params = new URLSearchParams({ view: VIEW_ID })
  publishedFields.forEach((name) =>
    params.append('fields[]', GRANTEE_FIELDS[name].id)
  )
  params.append('fields[]', PUBLISHED_ON_WEBSITE_FIELD_ID)

  return fetchAllRecords(PROJECTS_TABLE_ID, params, apiToken)
}

// The grantee columns to publish: the rendered ones visible in the view.
function selectGranteeColumns(projectsTable: Table): GranteeFieldName[] {
  const granteeView = findById(projectsTable.views, VIEW_ID, 'Grantee view')
  // A deleted column fails here by name; a hidden one is only left unpublished.
  for (const { name, id } of READ_FIELDS) {
    findById(projectsTable.fields, id, `"${name}" field`)
  }
  for (const { name, airtableName } of findRenamedFields(
    READ_FIELDS,
    projectsTable.fields
  )) {
    console.warn(
      `⚠️  Field "${name}" is named "${airtableName}" in Airtable — still synced by ID and written as "${name}"`
    )
  }
  // Airtable lists visibleFieldIds for grid views only. Without this check a
  // view of another type reads as one with every column hidden.
  const visibleFieldIds = granteeView.visibleFieldIds
  if (visibleFieldIds === undefined) {
    throw new Error(
      `View '${VIEW_ID}' returned no visibleFieldIds — is it still a grid view?`
    )
  }
  const selection = selectPublishedGranteeFields(visibleFieldIds)
  if (selection instanceof Error) throw selection
  const { published, hidden } = selection
  if (hidden.length > 0) {
    console.log(
      `ℹ️  Read by the site but hidden in the view, so not written: ${hidden.join(', ')}`
    )
  }
  const unrenderedFields = listUnrenderedViewFields(
    visibleFieldIds,
    projectsTable.fields
  )
  if (unrenderedFields.length > 0) {
    console.log(
      `ℹ️  Visible in the view but not read by the site, so not written: ${unrenderedFields.join(', ')}`
    )
  }
  return published
}

async function fetchGranteeDirectory(
  meta: TableMeta,
  apiToken: string
): Promise<TableRecord[]> {
  const contactsTable = findById(
    meta.tables,
    CONTACTS_TABLE_ID,
    'Contacts table'
  )
  const projectsTable = findById(
    meta.tables,
    PROJECTS_TABLE_ID,
    'Projects table'
  )
  const published = selectGranteeColumns(projectsTable)

  const allGranteeData = await fetchGranteeRecords(published, apiToken)
  const publishedRecords = filterPublishedRecords(
    allGranteeData,
    PUBLISHED_ON_WEBSITE_FIELD_ID
  )
  if (publishedRecords instanceof Error) throw publishedRecords
  const contactsMap = await mapContactIdsToNames(contactsTable, apiToken)
  const granteeData = toGranteeRecords(publishedRecords, contactsMap)
  if (granteeData instanceof Error) throw granteeData
  const missingFields = checkGranteeFieldsPresent(granteeData, published)
  if (missingFields instanceof Error) throw missingFields
  return granteeData
}

async function fetchGrantReports(
  meta: TableMeta,
  apiToken: string
): Promise<ParsedGrantReport[]> {
  const reportsTable = findById(
    meta.tables,
    PUBLISHED_REPORTS_TABLE_ID,
    'Published Reports table'
  )
  const reportsView = findById(
    reportsTable.views,
    REPORTS_VIEW_ID,
    'Reports view'
  )
  for (const id of reportFieldIdsToFetch()) {
    findById(reportsTable.fields, id, 'Published Reports field')
  }
  if (reportsView.visibleFieldIds === undefined) {
    throw new Error(
      `View '${REPORTS_VIEW_ID}' returned no visibleFieldIds — is it still a grid view?`
    )
  }
  const hidden = findHiddenReportFields(reportsView.visibleFieldIds)
  if (hidden.length > 0) {
    throw new Error(
      `Grant report fields hidden in the view: ${hidden.join(', ')}. The site needs them all.`
    )
  }

  // view = the Live filter and the public columns. fields[] = the columns the
  // sync reads, plus the status for its own Live check.
  const params = new URLSearchParams({ view: REPORTS_VIEW_ID })
  reportFieldIdsToFetch().forEach((id) => params.append('fields[]', id))
  const records = await fetchAllRecords(
    PUBLISHED_REPORTS_TABLE_ID,
    params,
    apiToken
  )
  const reports = toGrantReports(records)
  if (reports instanceof Error) throw reports
  console.log(`ℹ️  Live grant reports: ${reports.length}`)
  return reports
}

async function fetchGranteeProfiles(
  meta: TableMeta,
  apiToken: string
): Promise<ParsedGranteeProfile[]> {
  const granteesTable = findById(
    meta.tables,
    GRANTEES_TABLE_ID,
    'Grantees table'
  )
  const granteesView = findById(
    granteesTable.views,
    GRANTEES_VIEW_ID,
    'Grantees view'
  )
  for (const id of profileFieldIdsToFetch()) {
    findById(granteesTable.fields, id, 'Grantees field')
  }
  if (granteesView.visibleFieldIds === undefined) {
    throw new Error(
      `View '${GRANTEES_VIEW_ID}' returned no visibleFieldIds — is it still a grid view?`
    )
  }
  const hidden = findHiddenProfileFields(granteesView.visibleFieldIds)
  if (hidden.length > 0) {
    throw new Error(
      `Grantee profile fields hidden in the view: ${hidden.join(', ')}. The site needs them all.`
    )
  }

  // fields[] keeps any column programs add later out of the sync.
  const params = new URLSearchParams({ view: GRANTEES_VIEW_ID })
  profileFieldIdsToFetch().forEach((id) => params.append('fields[]', id))
  const records = await fetchAllRecords(GRANTEES_TABLE_ID, params, apiToken)
  const profiles = toGranteeProfiles(records)
  if (profiles instanceof Error) throw profiles
  console.log(`ℹ️  Grantee profiles: ${profiles.length}`)
  return profiles
}

// The legacy report links of every grant, before the directory filter. A bad row is
// skipped with a warning instead of failing the sync: see
// airtableLegacyReports.ts.
async function fetchLegacyGrantReports(
  meta: TableMeta,
  apiToken: string,
  publicGrantIds: ReadonlySet<string>
): Promise<LegacyGrantReport[]> {
  const table = findById(
    meta.tables,
    SUBMITTED_REPORTS_TABLE_ID,
    'Submitted Reports table'
  )
  const view = findById(
    table.views,
    LEGACY_REPORTS_VIEW_ID,
    'Legacy reports view'
  )
  for (const id of legacyReportFieldIdsToFetch()) {
    findById(table.fields, id, 'Submitted Reports field')
  }
  if (view.visibleFieldIds === undefined) {
    throw new Error(
      `View '${LEGACY_REPORTS_VIEW_ID}' returned no visibleFieldIds — is it still a grid view?`
    )
  }
  const hidden = findHiddenLegacyReportFields(view.visibleFieldIds)
  if (hidden.length > 0) {
    throw new Error(
      `Legacy report fields hidden in the view: ${hidden.join(', ')}. The site needs them all.`
    )
  }

  // The primary field (Report Id) names a skipped row in a way Programs can
  // search for. It is read for the warnings only, never written, and shown
  // only for published grants: see RowLabels.
  const labelFieldId = table.primaryFieldId
  const params = new URLSearchParams({ view: LEGACY_REPORTS_VIEW_ID })
  legacyReportFieldIdsToFetch().forEach((id) => params.append('fields[]', id))
  params.append('fields[]', labelFieldId)
  const records = await fetchAllRecords(
    SUBMITTED_REPORTS_TABLE_ID,
    params,
    apiToken
  )
  const { reports, skipped, linkedRows } = toLegacyGrantReports(records, {
    labelFieldId,
    publicGrantIds
  })
  writeStepOutput('legacy_skipped', skipped.length)
  if (skipped.length > 0) {
    console.warn(
      `⚠️  ${formatProblems(`${skipped.length} legacy report(s) skipped`, skipped)}`
    )
  }
  // Skipping a bad row is fine. Skipping every row means a change in Airtable
  // (a renamed option, a field turned into text) broke them all.
  if (linkedRows > 0 && reports.length === 0) {
    throw new Error(
      `All ${linkedRows} legacy report rows were skipped. Check the Submitted Reports fields: ${formatProblems('first problems', skipped.slice(0, 3))}`
    )
  }
  return reports
}

// The sync workflow reads this to show the count in the pull request. Outside
// GitHub Actions there is no output file, so nothing is written.
function writeStepOutput(name: string, value: number): void {
  const file = process.env.GITHUB_OUTPUT
  if (!file) return
  appendFileSync(file, `${name}=${value}\n`)
}

// Only grants in the directory have a card, so the file keeps their links only.
function keepDirectoryGrants(
  reports: LegacyGrantReport[],
  directory: TableRecord[]
): LegacyGrantReport[] {
  const grantIds = new Set(directory.map(({ id }) => id))
  const kept = reports.filter(({ grantId }) => grantIds.has(grantId))
  console.log(
    `ℹ️  Legacy grant reports: ${kept.length} (${reports.length - kept.length} on grants not in the directory)`
  )
  return kept
}

// A site path such as /img/grantee-reports/rec1/att1.webp, on disk.
function toFilePath(sitePath: string): string {
  return path.join(PUBLIC_DIR, sitePath)
}

async function fileExists(filePath: string): Promise<boolean> {
  return fs.access(filePath).then(
    () => true,
    () => false
  )
}

async function downloadImage(url: string): Promise<Buffer | Error> {
  const response = await fetch(url).catch((error: unknown) =>
    error instanceof Error ? error : new Error(String(error))
  )
  if (response instanceof Error) return response
  if (!response.ok) {
    return new Error(
      `download failed (${response.status} ${response.statusText})`
    )
  }
  const data = Buffer.from(await response.arrayBuffer())
  if (data.length > MAX_SOURCE_IMAGE_BYTES) {
    return new Error(`download is ${data.length} bytes, over the source limit`)
  }
  return data
}

// Downloads and normalizes one image, or reuses the file from an earlier run.
async function storeSyncedImage(
  target: ImageTarget,
  recordId: string,
  source: SyncedImageSource
): Promise<SyncedImage | Error> {
  const sitePath = syncedImagePath(target.dir, recordId, source.attachmentId)
  const filePath = toFilePath(sitePath)
  if (await fileExists(filePath)) {
    const size = await readStoredImageSize(filePath)
    if (size instanceof Error) return size
    return { path: sitePath, ...size, alt: source.alt }
  }

  const downloaded = await downloadImage(source.url)
  if (downloaded instanceof Error) return downloaded
  const image = await normalizeSyncedImage(downloaded, target.maxEdge)
  if (image instanceof Error) return image
  await fs.mkdir(path.dirname(filePath), { recursive: true })
  await fs.writeFile(filePath, image.data)
  return {
    path: sitePath,
    width: image.width,
    height: image.height,
    alt: source.alt
  }
}

function throwOnImageProblems(problems: string[], what: string): void {
  if (problems.length === 0) return
  throw new Error(
    formatProblems(`${problems.length} ${what} cannot be published`, problems)
  )
}

function reportName({ content }: ParsedGrantReport): string {
  return `${content.projectName} ${content.reportType} ${content.reportNumber} (ID: ${content.id})`
}

// Filters before the image download, so no image of a report on an
// unpublished grant is stored in public/. The log is public, so it shows
// counts only.
function keepPublishedReports(
  reports: ParsedGrantReport[],
  publicGrantIds: ReadonlySet<string>
): ParsedGrantReport[] {
  const kept = keepReportsOfPublishedGrants(reports, publicGrantIds)
  console.log(
    `ℹ️  Live grant reports: ${kept.length} (${reports.length - kept.length} on grants not in the directory)`
  )
  return kept
}

// Every image of every report is tried, so one run lists all bad images.
async function addReportImages(
  parsedReports: ParsedGrantReport[]
): Promise<UnlinkedGrantReport[]> {
  const reports: UnlinkedGrantReport[] = []
  const problems: string[] = []
  for (const parsed of parsedReports) {
    const images: SyncedImage[] = []
    for (const source of parsed.imageSources) {
      const image = await storeSyncedImage(
        REPORT_IMAGES,
        parsed.content.id,
        source
      )
      if (image instanceof Error) {
        problems.push(
          `Report ${reportName(parsed)}, attachment ${source.attachmentId}: ${image.message}`
        )
      } else {
        images.push(image)
      }
    }
    reports.push({ ...parsed.content, images })
  }
  throwOnImageProblems(problems, 'image(s)')
  return reports
}

// Filtered before the logos, so a logo of an unpublished grantee is never
// stored in public/. The log is public, so it gives a count, never a name.
function keepPublishedProfiles(
  profiles: ParsedGranteeProfile[],
  publishedGrantIds: ReadonlySet<string>
): ParsedGranteeProfile[] {
  const kept = keepPublishedGrantees(profiles, publishedGrantIds)
  console.log(
    `ℹ️  Grantee profiles with a published grant: ${kept.length} (${profiles.length - kept.length} left out)`
  )
  return kept
}

async function addProfileLogos(
  parsedProfiles: ParsedGranteeProfile[]
): Promise<GranteeProfile[]> {
  const profiles: GranteeProfile[] = []
  const problems: string[] = []
  for (const { content, logoSource } of parsedProfiles) {
    if (logoSource === null) {
      profiles.push({ ...content, logo: null })
      continue
    }
    const logo = await storeSyncedImage(PROFILE_LOGOS, content.id, logoSource)
    if (logo instanceof Error) {
      problems.push(
        `Grantee ${content.name} (ID: ${content.id}), logo: ${logo.message}`
      )
      continue
    }
    profiles.push({ ...content, logo })
  }
  throwOnImageProblems(problems, 'logo(s)')
  return profiles
}

async function listStoredImages(dir: string): Promise<string[]> {
  const dirPath = toFilePath(dir)
  if (!(await fileExists(dirPath))) return []
  const entries = await fs.readdir(dirPath, {
    recursive: true,
    withFileTypes: true
  })
  return entries
    .filter((entry) => entry.isFile())
    .map((entry) =>
      path.posix.join(
        dir,
        path
          .relative(dirPath, path.join(entry.parentPath, entry.name))
          .split(path.sep)
          .join('/')
      )
    )
}

// Runs after the JSON is written, so a failed run never deletes an image that
// the committed JSON still points to.
async function removeOrphanImages(
  dir: string,
  usedPaths: ReadonlySet<string>
): Promise<void> {
  const orphans = findOrphanImagePaths(await listStoredImages(dir), usedPaths)
  for (const orphan of orphans) {
    await fs.rm(toFilePath(orphan))
  }
  // Empty record folders are left behind by the deletes above.
  const dirPath = toFilePath(dir)
  if (!(await fileExists(dirPath))) return
  for (const folder of await fs.readdir(dirPath)) {
    const folderPath = path.join(dirPath, folder)
    if ((await fs.readdir(folderPath)).length === 0) await fs.rmdir(folderPath)
  }
  if (orphans.length > 0) {
    console.log(`ℹ️  Removed ${orphans.length} unused image(s) from ${dir}`)
  }
}

// Names the part in its error: a request or metadata error, such as
// "Failed to fetch Airtable data; Status: 403", does not say which table.
async function runSyncPart<T>(
  name: string,
  part: () => Promise<T>
): Promise<T | Error> {
  const result = await tryCatchAsync(part)
  return result instanceof Error
    ? new Error(`${name}: ${result.message}`)
    : result
}

// A report gets its URL from its grantee's slug, so linking needs the
// profiles. It runs whenever both parts pass, even if the directory fails, so
// the run lists the linking problems with the directory's. When the profiles
// fail, there is no slug to trust, and their error stands for both parts.
function linkReportsResult(
  reports: UnlinkedGrantReport[] | Error,
  profiles: GranteeProfile[] | Error
): GrantReport[] | Error {
  if (reports instanceof Error) return reports
  if (profiles instanceof Error) {
    return new Error(
      'Grant reports: not linked to grantees, because the grantee profiles failed'
    )
  }
  const linked = linkReportsToGrantees(reports, { grantees: profiles })
  return linked instanceof Error
    ? new Error(`Grant reports: ${linked.message}`)
    : linked
}

async function importAirtableData() {
  const apiToken = process.env.AIRTABLE_API_TOKEN
  if (!apiToken) {
    throw new Error(
      'Missing Airtable configuration. Please set AIRTABLE_API_TOKEN in your environment variables.'
    )
  }

  const url = `https://api.airtable.com/v0/meta/bases/${BASE_ID}/tables?include=visibleFieldIds`
  const meta: TableMeta = await fetch(url, {
    headers: { Authorization: `Bearer ${apiToken}` }
  }).then((r) => {
    if (!r.ok)
      throw new Error(
        `Failed to fetch Airtable metadata; Status: ${r.status} ${r.statusText}`
      )
    return r.json()
  })

  // Each part throws when it fails. Catching each one here lets the others
  // still run, so one failed run reports the problems of all four. A part
  // that passes has already stored its new images, so a failed run can leave
  // image files that no JSON points to. In CI the runner discards them. After
  // a failed local run they show as untracked under public/img; discard them,
  // or keep them: the next passing run reuses them, or deletes those no
  // record needs.
  const directoryResult = await runSyncPart('Grantee directory', () =>
    fetchGranteeDirectory(meta, apiToken)
  )
  // A failed directory names no grant as public, so the warnings fall back
  // to record IDs, and no report image is downloaded.
  const publicGrantIds = new Set(
    directoryResult instanceof Error ? [] : directoryResult.map(({ id }) => id)
  )
  const reportsResult = await runSyncPart('Grant reports', async () =>
    addReportImages(
      keepPublishedReports(
        await fetchGrantReports(meta, apiToken),
        publicGrantIds
      )
    )
  )
  // Without the directory there is no list of published grants to filter
  // the profiles by, so they are not fetched at all.
  const profilesResult =
    directoryResult instanceof Error
      ? new Error(
          'Grantee profiles: not synced, because the grantee directory failed'
        )
      : await runSyncPart('Grantee profiles', async () =>
          addProfileLogos(
            keepPublishedProfiles(
              await fetchGranteeProfiles(meta, apiToken),
              publicGrantIds
            )
          )
        )
  const legacyResult = await runSyncPart('Legacy grant reports', () =>
    fetchLegacyGrantReports(meta, apiToken, publicGrantIds)
  )
  const linkedReportsResult = linkReportsResult(reportsResult, profilesResult)
  const results = collectResults([
    directoryResult,
    linkedReportsResult,
    profilesResult,
    legacyResult
  ])
  if (results instanceof Error) throw results
  const [granteeData, grantReports, granteeProfiles, allLegacyReports] = results
  const legacyReports = keepDirectoryGrants(allLegacyReports, granteeData)

  // Written only after every part succeeds, so a failed run leaves no file
  // half-updated.
  const changed = [
    await writeAirtableJson(granteeData, GRANTEE_JSON_FILE),
    await writeAirtableJson(grantReports, GRANT_REPORTS_JSON_FILE),
    await writeAirtableJson(granteeProfiles, GRANTEE_PROFILES_JSON_FILE),
    await writeAirtableJson(legacyReports, LEGACY_REPORTS_JSON_FILE)
  ]
  if (changed.includes(true)) await writeLastUpdated()
  else console.log('ℹ️  Airtable data unchanged, last-updated.json kept')
  await removeOrphanImages(
    REPORT_IMAGES_DIR,
    new Set(grantReports.flatMap(({ images }) => images.map((i) => i.path)))
  )
  await removeOrphanImages(
    PROFILE_IMAGES_DIR,
    new Set(granteeProfiles.flatMap(({ logo }) => (logo ? [logo.path] : [])))
  )
}

importAirtableData().catch((err) => {
  console.error(
    '❌ Airtable sync failed:',
    err instanceof Error ? err.message : err
  )
  process.exit(1)
})
