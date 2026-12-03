import type {
  GrantReport,
  GrantReportContent,
  GrantReportType,
  GranteeProfileContent,
  ParsedGrantReport,
  RawTableRecord,
  SyncedImageSource,
  UnlinkedGrantReport
} from '@/types/airtable'
import {
  describeValue,
  formatProblems,
  isRecordId,
  isIsoDate,
  isStringArray,
  nonBlankString,
  partitionRecordResults,
  readImageField,
  recordProblemsError
} from './airtableFieldValues'

// Record-shaping helpers for the grant report part of scripts/import-airtable.ts.
// A report with a required value missing, a value of the wrong shape, or an
// image that breaks the rules in airtableFieldValues.ts fails the whole sync.
// Programs fix the record, and the next run picks it up. The site keeps the
// last good data in the meantime.

// Only reports with this status reach the site. The view filters on it too,
// but the sync checks again, so a change to the view cannot publish a draft.
export const LIVE_STATUS = 'Live'
export const PUBLICATION_STATUS_FIELD_ID = 'fldOJhHIcLOrM9EYe'

export const REPORT_TYPES = [
  'Interim Report',
  'Final Report'
] as const satisfies readonly GrantReportType[]

// The Published Reports columns the sync reads, by field ID so a rename in
// Airtable changes nothing. Names are for error messages and match Airtable.
// The five lookups come from Submitted Reports through Source Submission, so
// the sync never reads that table and its private fields.
export const REPORT_FIELDS = {
  publishedDate: { id: 'fldoN3aDnVtZlXQ4A', name: 'Published Date' },
  reportingPeriodStart: {
    id: 'flduj37A8KGAhylZJ',
    name: 'Public Reporting Period Start Date'
  },
  reportingPeriodEnd: {
    id: 'flduaIOVGG4VxMfo6',
    name: 'Public Reporting Period End Date'
  },
  summary: { id: 'fld28HOMQQ4a1jiiP', name: 'Public Summary' },
  progressOnObjectives: {
    id: 'fldrpkp7d3RBPP430',
    name: 'Public Progress on Objectives'
  },
  whoBenefits: {
    id: 'fldsqv9LA0a1DcbrH',
    name: 'Public Who Benefits'
  },
  outputs: { id: 'fldDp63OWGlRG5LXs', name: 'Public Outputs' },
  whatsNext: {
    id: 'fldL501vcKXqv2sa3',
    name: "Public What's Next"
  },
  license: { id: 'fldJCnJ59Axvg669R', name: 'Public License' },
  outputTypes: {
    id: 'fldCeozUFvl6wWer1',
    name: 'Public Output Types'
  },
  interledgerTechnologies: {
    id: 'fldx32fxwzwvwOAjV',
    name: 'Public Interledger Technologies Used'
  },
  projectName: {
    id: 'fldcIKU0yVefudlLf',
    name: 'Grantee Project Name'
  },
  reportType: {
    id: 'fldFqBwovEDAd0zEB',
    name: 'Submitted Report Type'
  },
  reportNumber: {
    id: 'fld7cg0Ehni9NEVa8',
    name: 'Submitted Report Num'
  },
  // A lookup of the submission's Projects link, so it holds the grant's
  // record ID. A project name is not unique: one grantee can have two grants
  // with the same name.
  grantRecord: { id: 'fldahnD71g8colQsZ', name: 'Grant Record' },
  // The ID that Programs use for the grant, for example 20260504. It is in
  // the report URL, so two grants of one grantee never share a URL.
  projectId: { id: 'fldzQX4wACjAnsD5Z', name: 'Project id' },
  image1: { id: 'fldQY4Dses4064EI3', name: 'Public Image 1' },
  image2: { id: 'fld7WuZSUfppIE3Qs', name: 'Public Image 2' },
  image3: { id: 'fld5bJMgKQXnQ91A4', name: 'Public Image 3' },
  imageDescription1: {
    id: 'fldxrUoNBNENy9IvG',
    name: 'Public Image Description 1'
  },
  imageDescription2: {
    id: 'fld5HLgJxoKiua1xW',
    name: 'Public Image Description 2'
  },
  imageDescription3: {
    id: 'fldpDA5UedHLxTVXP',
    name: 'Public Image Description 3'
  }
} as const satisfies Record<string, { id: string; name: string }>

type ReportFieldKey = keyof typeof REPORT_FIELDS

// Each image field and the description that is its alt text, in page order.
const IMAGE_SLOTS = [
  { image: 'image1', description: 'imageDescription1' },
  { image: 'image2', description: 'imageDescription2' },
  { image: 'image3', description: 'imageDescription3' }
] as const satisfies readonly {
  image: ReportFieldKey
  description: ReportFieldKey
}[]

// Projects build it from the approval year and a record number: 20260504.
export const PROJECT_ID_PATTERN = /^\d+$/

function readDate(value: unknown): string | undefined {
  return typeof value === 'string' && isIsoDate(value) ? value : undefined
}

function readOptions(value: unknown): string[] | undefined {
  return isStringArray(value) ? value : undefined
}

// A lookup returns one value per linked record. A report links to exactly one
// submission, so any other count means the link is broken.
function readSingleLookup(value: unknown): unknown {
  return Array.isArray(value) && value.length === 1 ? value[0] : undefined
}

// Reads the fields of one record. A reader that fails records the problem and
// returns a placeholder, which is safe because toGrantReport returns an Error
// instead of the report when there is any problem.
function createFieldReader(fields: Record<string, unknown>) {
  const problems: string[] = []
  const fail = <T>(key: ReportFieldKey, expected: string, placeholder: T) => {
    const { name, id } = REPORT_FIELDS[key]
    problems.push(
      `"${name}": expected ${expected}, got ${describeValue(fields[id])}`
    )
    return placeholder
  }
  const raw = (key: ReportFieldKey) => fields[REPORT_FIELDS[key].id]

  return {
    problems,
    date(key: ReportFieldKey): string {
      return readDate(raw(key)) ?? fail(key, 'a date', '')
    },
    // Programs can leave a report date empty.
    optionalDate(key: ReportFieldKey): string | null {
      if (raw(key) === undefined) return null
      return readDate(raw(key)) ?? fail(key, 'a date', null)
    },
    // Airtable omits an empty multiple-select field from the record.
    options(key: ReportFieldKey): string[] {
      if (raw(key) === undefined) return []
      return readOptions(raw(key)) ?? fail(key, 'a list of options', [])
    },
    lookupText(key: ReportFieldKey): string {
      const value = nonBlankString(readSingleLookup(raw(key)))
      return value ?? fail(key, 'exactly one text value', '')
    },
    lookupProjectId(key: ReportFieldKey): string {
      const value = nonBlankString(readSingleLookup(raw(key)))?.trim()
      return value !== undefined && PROJECT_ID_PATTERN.test(value)
        ? value
        : fail(key, 'exactly one Project id of digits', '')
    },
    lookupRecordId(key: ReportFieldKey): string {
      const value = readSingleLookup(raw(key))
      return isRecordId(value)
        ? value
        : fail(key, 'exactly one linked record', '')
    },
    lookupNumber(key: ReportFieldKey): number {
      const value = readSingleLookup(raw(key))
      return typeof value === 'number' && Number.isInteger(value) && value > 0
        ? value
        : fail(key, 'exactly one whole number', 0)
    },
    reportType(key: ReportFieldKey): GrantReportType {
      const value = readSingleLookup(raw(key))
      return isReportType(value)
        ? value
        : fail(key, REPORT_TYPES.join(' or '), REPORT_TYPES[0])
    },
    // Empty text is allowed: a report section can be empty, and an image
    // without a description shows with alt="".
    optionalText(key: ReportFieldKey): string {
      const value = raw(key)
      if (value === undefined) return ''
      return typeof value === 'string'
        ? (nonBlankString(value) ?? '')
        : fail(key, 'text', '')
    },
    image(key: ReportFieldKey, alt: string): SyncedImageSource | undefined {
      const result = readImageField(raw(key), alt)
      if (result !== undefined && 'expected' in result) {
        return fail(key, result.expected, undefined)
      }
      return result
    }
  }
}

function isReportType(value: unknown): value is GrantReportType {
  return REPORT_TYPES.some((type) => type === value)
}

// The report as programs know it, so a failure names a record they can find.
function reportLabel(raw: RawTableRecord): string {
  const name = nonBlankString(
    readSingleLookup(raw.fields[REPORT_FIELDS.projectName.id])
  )
  const type = readSingleLookup(raw.fields[REPORT_FIELDS.reportType.id])
  const number = readSingleLookup(raw.fields[REPORT_FIELDS.reportNumber.id])
  const parts = [name, type, number].filter((part) => part !== undefined)
  return parts.length === 0 ? raw.id : `${parts.join(' ')} (ID: ${raw.id})`
}

export function isLiveReport(raw: RawTableRecord): boolean {
  return raw.fields[PUBLICATION_STATUS_FIELD_ID] === LIVE_STATUS
}

// The page shows the period only with both dates, so one date alone would
// vanish without an error. Both empty is fine.
function reportingPeriodProblems(
  start: string | null,
  end: string | null
): string[] {
  const { reportingPeriodStart, reportingPeriodEnd } = REPORT_FIELDS
  if ((start === null) !== (end === null)) {
    return [
      `"${reportingPeriodStart.name}" and "${reportingPeriodEnd.name}": expected both dates or neither, got only ${start === null ? 'the end' : 'the start'}`
    ]
  }
  if (start !== null && end !== null && start > end) {
    return [
      `"${reportingPeriodStart.name}": expected a date on or before the end date ${end}, got ${start}`
    ]
  }
  return []
}

// Every problem in the record is listed, so programs can fix it in one pass.
export function toGrantReport(raw: RawTableRecord): ParsedGrantReport | Error {
  const read = createFieldReader(raw.fields)
  const content: GrantReportContent = {
    id: raw.id,
    grantId: read.lookupRecordId('grantRecord'),
    projectId: read.lookupProjectId('projectId'),
    projectName: read.lookupText('projectName'),
    reportType: read.reportType('reportType'),
    reportNumber: read.lookupNumber('reportNumber'),
    publishedDate: read.date('publishedDate'),
    reportingPeriodStart: read.optionalDate('reportingPeriodStart'),
    reportingPeriodEnd: read.optionalDate('reportingPeriodEnd'),
    summary: read.optionalText('summary'),
    progressOnObjectives: read.optionalText('progressOnObjectives'),
    whoBenefits: read.optionalText('whoBenefits'),
    outputs: read.optionalText('outputs'),
    whatsNext: read.optionalText('whatsNext'),
    license: read.optionalText('license'),
    outputTypes: read.options('outputTypes'),
    interledgerTechnologies: read.options('interledgerTechnologies')
  }
  // A description is read only for a slot with an image: on its own it is
  // never published, so it cannot fail the sync. It is read even when the
  // image fails, so the record lists both problems in one run.
  const imageSources = IMAGE_SLOTS.flatMap(({ image, description }) => {
    if (raw.fields[REPORT_FIELDS[image].id] === undefined) return []
    return read.image(image, read.optionalText(description)) ?? []
  })

  const problems = [
    ...read.problems,
    ...reportingPeriodProblems(
      content.reportingPeriodStart,
      content.reportingPeriodEnd
    )
  ]
  if (problems.length === 0) return { content, imageSources }
  return new Error(formatProblems(`Report ${reportLabel(raw)}`, problems))
}

// Sorted by project, then report type and number, so a change to the view's
// sort in Airtable does not reorder the committed file.
function compareReports(
  { content: a }: ParsedGrantReport,
  { content: b }: ParsedGrantReport
): number {
  return (
    a.projectName.localeCompare(b.projectName, 'en') ||
    a.grantId.localeCompare(b.grantId) ||
    REPORT_TYPES.indexOf(a.reportType) - REPORT_TYPES.indexOf(b.reportType) ||
    a.reportNumber - b.reportNumber ||
    a.id.localeCompare(b.id)
  )
}

// Keeps the Live reports and shapes them. One bad report fails the whole set,
// with every bad report listed. Zero reports is valid: none may be Live yet.
export function toGrantReports(
  records: RawTableRecord[]
): ParsedGrantReport[] | Error {
  const { values, problems } = partitionRecordResults(
    records.filter(isLiveReport).map(toGrantReport)
  )
  if (problems.length > 0) {
    return recordProblemsError(problems, 'report(s) cannot be published')
  }
  return values.sort(compareReports)
}

// Live in Published Reports does not mean the grant is in the directory, and a
// grant left out of it is left out on purpose. The sync leaves out its reports
// before the checks, because a check error names the report in the public log.
export function keepReportsOfPublishedGrants(
  records: readonly RawTableRecord[],
  publishedGrantIds: ReadonlySet<string>
): RawTableRecord[] {
  return records.filter(({ fields }) => {
    const grants = fields[REPORT_FIELDS.grantRecord.id]
    return (
      Array.isArray(grants) &&
      grants.some((id) => typeof id === 'string' && publishedGrantIds.has(id))
    )
  })
}

// The view decides what is public. A report field hidden there is a field
// programs do not want on the site, but the site needs all of them, so the
// sync stops and names it instead of writing reports without it.
export function findHiddenReportFields(visibleFieldIds: string[]): string[] {
  return Object.values(REPORT_FIELDS)
    .filter(({ id }) => !visibleFieldIds.includes(id))
    .map(({ name }) => name)
}

// The status is read for the Live check only. It is never written.
export function reportFieldIdsToFetch(): string[] {
  return [
    ...Object.values(REPORT_FIELDS).map(({ id }) => id),
    PUBLICATION_STATUS_FIELD_ID
  ]
}

export interface GrantContext {
  grantees: readonly Pick<GranteeProfileContent, 'slug' | 'grantIds'>[]
}

function linkReport(
  report: UnlinkedGrantReport,
  { grantees }: GrantContext
): GrantReport | Error {
  const owners = grantees.filter(({ grantIds }) =>
    grantIds.includes(report.grantId)
  )
  const [owner] = owners
  if (owners.length !== 1 || owner === undefined) {
    const label = `${report.projectName} ${report.reportType} ${report.reportNumber} (ID: ${report.id})`
    return new Error(
      formatProblems(`Report ${label}`, [
        `grant ${report.grantId}: expected exactly one grantee in Grantees, found ${owners.length}`
      ])
    )
  }
  return { ...report, granteeSlug: owner.slug }
}

// The report URL is built from these three. Two Live reports that share them
// are a resubmission that was published twice, so Programs must withdraw one.
function findSharedReportKeys(
  reports: readonly UnlinkedGrantReport[]
): string[] {
  const idsByKey = new Map<string, string[]>()
  for (const { projectId, reportType, reportNumber, id } of reports) {
    const key = `grant ${projectId}, ${reportType} ${reportNumber}`
    idsByKey.set(key, [...(idsByKey.get(key) ?? []), id])
  }
  return [...idsByKey]
    .filter(([, ids]) => ids.length > 1)
    .map(([key, ids]) => `${key} is used by ${ids.join(', ')}`)
}

// Adds the grantee slug that the report URL needs. One report that cannot be
// placed, or two that share a URL, fail the whole set. Both checks always run,
// so one error lists every problem of both kinds.
export function linkReportsToGrantees(
  reports: readonly UnlinkedGrantReport[],
  context: GrantContext
): GrantReport[] | Error {
  const { values, problems } = partitionRecordResults(
    reports.map((report) => linkReport(report, context))
  )
  // Grantee-independent, so it checks the reports that could not be placed too.
  const shared = findSharedReportKeys(reports)
  const errors = [
    ...(problems.length > 0
      ? [recordProblemsError(problems, 'report(s) cannot be placed')]
      : []),
    ...(shared.length > 0
      ? [recordProblemsError(shared, 'report URL(s) used twice')]
      : [])
  ]
  if (errors.length > 0) {
    return new Error(errors.map(({ message }) => message).join('\n\n'))
  }
  return values
}
