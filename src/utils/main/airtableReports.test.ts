import { describe, expect, it } from 'vitest'
import type {
  ParsedGrantReport,
  RawTableRecord,
  UnlinkedGrantReport
} from '@/types/airtable'
import {
  ALLOWED_IMAGE_TYPES,
  MAX_SOURCE_IMAGE_BYTES
} from './airtableFieldValues'
import {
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
} from './airtableReports'

const CREATED = '2026-11-15T00:00:00.000Z'
const F = REPORT_FIELDS
const GRANT_ID = 'recUSF6jZiBVoqG01'
const PROJECT_ID = '20260504'

// A Live report with every field set, as the API returns it (keyed by field ID).
function liveReport(
  overrides: Record<string, unknown> = {},
  id = 'rec1'
): RawTableRecord {
  return {
    id,
    createdTime: CREATED,
    fields: {
      [PUBLICATION_STATUS_FIELD_ID]: LIVE_STATUS,
      [F.publishedDate.id]: '2026-11-20',
      [F.reportingPeriodStart.id]: '2026-05-01',
      [F.reportingPeriodEnd.id]: '2026-10-31',
      [F.summary.id]: 'We **shipped** it.\n',
      [F.progressOnObjectives.id]: 'Progress',
      [F.whoBenefits.id]: 'Merchants',
      [F.outputs.id]: 'A library',
      [F.whatsNext.id]: 'More',
      [F.license.id]: 'Apache-2.0',
      [F.outputTypes.id]: ['Software or code'],
      [F.interledgerTechnologies.id]: ['Open Payments'],
      [F.projectName.id]: ['Gib'],
      [F.reportType.id]: ['Interim Report'],
      [F.reportNumber.id]: [1],
      [F.grantRecord.id]: [GRANT_ID],
      [F.projectId.id]: [PROJECT_ID],
      ...overrides
    }
  }
}

// An Airtable attachment object as the API returns it.
function attachment(overrides: Record<string, unknown> = {}) {
  return {
    id: 'att1',
    url: 'https://v5.airtableusercontent.com/att1',
    filename: 'photo.jpg',
    size: 1000,
    type: 'image/jpeg',
    ...overrides
  }
}

function expectParsed(result: unknown): ParsedGrantReport {
  expect(result).not.toBeInstanceOf(Error)
  return result as ParsedGrantReport
}

function idsOf(result: unknown): string[] {
  expect(result).not.toBeInstanceOf(Error)
  return (result as ParsedGrantReport[]).map(({ content }) => content.id)
}

function expectError(result: unknown): Error {
  expect(result).toBeInstanceOf(Error)
  return result as Error
}

describe('toGrantReport', () => {
  it('maps a complete record to the report shape', () => {
    expect(expectParsed(toGrantReport(liveReport())).content).toEqual({
      id: 'rec1',
      grantId: GRANT_ID,
      projectId: PROJECT_ID,
      projectName: 'Gib',
      reportType: 'Interim Report',
      reportNumber: 1,
      publishedDate: '2026-11-20',
      reportingPeriodStart: '2026-05-01',
      reportingPeriodEnd: '2026-10-31',
      summary: 'We **shipped** it.',
      progressOnObjectives: 'Progress',
      whoBenefits: 'Merchants',
      outputs: 'A library',
      whatsNext: 'More',
      license: 'Apache-2.0',
      outputTypes: ['Software or code'],
      interledgerTechnologies: ['Open Payments']
    })
  })

  it('returns no image sources when no image field is set', () => {
    expect(expectParsed(toGrantReport(liveReport())).imageSources).toEqual([])
  })

  it('returns one source per image, in slot order, with its description as alt', () => {
    const parsed = expectParsed(
      toGrantReport(
        liveReport({
          [F.image3.id]: [attachment({ id: 'att3' })],
          [F.imageDescription3.id]: '  A chart  ',
          [F.image1.id]: [attachment({ id: 'att1', size: 2048 })]
        })
      )
    )
    expect(parsed.imageSources).toEqual([
      {
        attachmentId: 'att1',
        url: 'https://v5.airtableusercontent.com/att1',
        sizeBytes: 2048,
        alt: ''
      },
      {
        attachmentId: 'att3',
        url: 'https://v5.airtableusercontent.com/att1',
        sizeBytes: 1000,
        alt: 'A chart'
      }
    ])
  })

  it('gives an image with a blank description empty alt text', () => {
    const parsed = expectParsed(
      toGrantReport(
        liveReport({
          [F.image1.id]: [attachment()],
          [F.imageDescription1.id]: '   '
        })
      )
    )
    expect(parsed.imageSources[0]?.alt).toBe('')
  })

  it('fails on an image description that is not text', () => {
    for (const description of [42, { error: '#ERROR!' }]) {
      const error = expectError(
        toGrantReport(
          liveReport({
            [F.image1.id]: [attachment()],
            [F.imageDescription1.id]: description
          })
        )
      )
      expect(error.message).toContain(
        `"Public Image Description 1": expected text, got ${JSON.stringify(description)}`
      )
    }
  })

  it('lists a bad description with a bad image in the same slot', () => {
    const error = expectError(
      toGrantReport(
        liveReport({
          [F.image1.id]: [attachment({ type: 'image/heic' })],
          [F.imageDescription1.id]: 42
        })
      )
    )
    expect(error.message).toContain('"Public Image 1": expected a file of type')
    expect(error.message).toContain(
      '"Public Image Description 1": expected text, got 42'
    )
  })

  it('ignores the description of a slot with no image, which is never published', () => {
    const parsed = expectParsed(
      toGrantReport(liveReport({ [F.imageDescription2.id]: 42 }))
    )
    expect(parsed.imageSources).toEqual([])
  })

  it('accepts every allowed image type', () => {
    for (const type of ALLOWED_IMAGE_TYPES) {
      expectParsed(
        toGrantReport(liveReport({ [F.image1.id]: [attachment({ type })] }))
      )
    }
  })

  it('fails on an image type the site does not accept', () => {
    for (const type of ['image/heic', 'application/pdf', 'image/gif']) {
      const error = expectError(
        toGrantReport(liveReport({ [F.image2.id]: [attachment({ type })] }))
      )
      expect(error.message).toContain('"Public Image 2"')
      expect(error.message).toContain(`(got ${type})`)
    }
  })

  it('fails on a file over the source size limit', () => {
    const error = expectError(
      toGrantReport(
        liveReport({
          [F.image1.id]: [attachment({ size: MAX_SOURCE_IMAGE_BYTES + 1 })]
        })
      )
    )
    expect(error.message).toContain(
      '"Public Image 1": expected a file of at most 50 MB'
    )
  })

  it('fails on an attachment without a url', () => {
    expectError(
      toGrantReport(
        liveReport({ [F.image1.id]: [attachment({ url: undefined })] })
      )
    )
  })

  it('lists every problem in one error, named by the Airtable field', () => {
    const error = expectError(
      toGrantReport(
        liveReport({
          [F.summary.id]: 42,
          [F.publishedDate.id]: undefined,
          [F.outputTypes.id]: 'Dataset'
        })
      )
    )
    expect(error.message).toContain('Gib Interim Report 1 (ID: rec1)')
    expect(error.message).toContain('"Public Summary": expected text')
    expect(error.message).toContain(
      '"Published Date": expected a date, got missing'
    )
    expect(error.message).toContain(
      '"Public Output Types": expected a list of options'
    )
  })

  it('accepts a report with every content field empty', () => {
    const parsed = expectParsed(
      toGrantReport(
        liveReport({
          [F.reportingPeriodStart.id]: undefined,
          [F.reportingPeriodEnd.id]: undefined,
          [F.summary.id]: undefined,
          [F.progressOnObjectives.id]: '   ',
          [F.whoBenefits.id]: undefined,
          [F.outputs.id]: undefined,
          [F.whatsNext.id]: undefined,
          [F.license.id]: undefined,
          [F.outputTypes.id]: undefined,
          [F.interledgerTechnologies.id]: []
        })
      )
    )
    expect(parsed.content).toMatchObject({
      reportingPeriodStart: null,
      reportingPeriodEnd: null,
      summary: '',
      progressOnObjectives: '',
      whoBenefits: '',
      outputs: '',
      whatsNext: '',
      license: '',
      outputTypes: [],
      interledgerTechnologies: []
    })
  })

  it('fails on a Project id that is not one value of digits', () => {
    for (const value of [
      undefined,
      [],
      ['2026-0504'],
      ['20260504', '20260505'],
      ['  ']
    ]) {
      const error = expectError(
        toGrantReport(liveReport({ [F.projectId.id]: value }))
      )
      expect(error.message).toContain(
        '"Project id": expected exactly one Project id of digits'
      )
    }
  })

  it('reads the Project id lookup as Airtable returns it: one text value', () => {
    // A lookup of the text field "Project id" in Submitted Reports.
    const parsed = expectParsed(
      toGrantReport(liveReport({ [F.projectId.id]: ['20260504'] }))
    )
    expect(parsed.content.projectId).toBe('20260504')
  })

  it('fails on a Project id sent as a number, which means the field type changed', () => {
    const error = expectError(
      toGrantReport(liveReport({ [F.projectId.id]: [20260504] }))
    )
    expect(error.message).toContain(
      '"Project id": expected exactly one Project id of digits'
    )
  })

  it('fails when only one reporting period date is set', () => {
    for (const [field, missing] of [
      [F.reportingPeriodEnd.id, 'the start'],
      [F.reportingPeriodStart.id, 'the end']
    ]) {
      const error = expectError(
        toGrantReport(liveReport({ [field]: undefined }))
      )
      expect(error.message).toContain(
        `expected both dates or neither, got only ${missing}`
      )
    }
  })

  it('fails when the reporting period starts after it ends', () => {
    const error = expectError(
      toGrantReport(
        liveReport({
          [F.reportingPeriodStart.id]: '2026-11-01',
          [F.reportingPeriodEnd.id]: '2026-10-31'
        })
      )
    )
    expect(error.message).toContain(
      '"Public Reporting Period Start Date": expected a date on or before the end date 2026-10-31, got 2026-11-01'
    )
  })

  it('accepts a reporting period of one day', () => {
    expectParsed(
      toGrantReport(
        liveReport({
          [F.reportingPeriodStart.id]: '2026-10-31',
          [F.reportingPeriodEnd.id]: '2026-10-31'
        })
      )
    )
  })

  it('fails when an image field holds more than one file', () => {
    const error = expectError(
      toGrantReport(
        liveReport({
          [F.image2.id]: [attachment(), attachment({ id: 'att2' })]
        })
      )
    )
    expect(error.message).toContain('"Public Image 2": expected at most 1 file')
  })

  it('fails when a lookup does not resolve to exactly one value', () => {
    const none = expectError(
      toGrantReport(liveReport({ [F.projectName.id]: [] }))
    )
    expect(none.message).toContain('"Grantee Project Name"')
    expect(none.message).toContain('(ID: rec1)')

    const two = expectError(
      toGrantReport(liveReport({ [F.reportNumber.id]: [1, 2] }))
    )
    expect(two.message).toContain(
      '"Submitted Report Num": expected exactly one whole number, got 2 value(s)'
    )
  })

  it('fails on a grant link that is not exactly one record ID', () => {
    for (const value of [
      [],
      [GRANT_ID, GRANT_ID],
      ['Gib 2022'],
      GRANT_ID,
      [[GRANT_ID]],
      undefined
    ]) {
      const error = expectError(
        toGrantReport(liveReport({ [F.grantRecord.id]: value }))
      )
      expect(error.message).toContain(
        '"Grant Record": expected exactly one linked record'
      )
    }
  })

  it('fails on a report number that is not a positive whole number', () => {
    for (const value of [0, 1.5, '1']) {
      expectError(toGrantReport(liveReport({ [F.reportNumber.id]: [value] })))
    }
  })

  it('fails on an unknown report type', () => {
    const error = expectError(
      toGrantReport(liveReport({ [F.reportType.id]: ['Annual Report'] }))
    )
    expect(error.message).toContain('expected Interim Report or Final Report')
  })

  it('fails on a date that is not YYYY-MM-DD', () => {
    expectError(
      toGrantReport(liveReport({ [F.reportingPeriodEnd.id]: '31/10/2026' }))
    )
  })

  it('fails on a date that does not exist', () => {
    const error = expectError(
      toGrantReport(liveReport({ [F.publishedDate.id]: '2026-02-30' }))
    )
    expect(error.message).toContain('"Published Date": expected a date')
  })

  it('falls back to the record ID when the report cannot be named', () => {
    const error = expectError(
      toGrantReport(
        liveReport({
          [F.projectName.id]: undefined,
          [F.reportType.id]: undefined,
          [F.reportNumber.id]: undefined
        })
      )
    )
    expect(error.message).toMatch(/^Report rec1:/)
  })
})

describe('toGrantReports', () => {
  it('keeps Live reports only', () => {
    const draft = liveReport({ [PUBLICATION_STATUS_FIELD_ID]: 'Draft' }, 'rec2')
    const withdrawn = liveReport(
      { [PUBLICATION_STATUS_FIELD_ID]: 'Withdrawn' },
      'rec3'
    )
    const noStatus = liveReport(
      { [PUBLICATION_STATUS_FIELD_ID]: undefined },
      'rec4'
    )
    const result = toGrantReports([liveReport(), draft, withdrawn, noStatus])
    expect(idsOf(result)).toEqual(['rec1'])
  })

  it('does not fail on a bad report that is not Live', () => {
    const badDraft = liveReport(
      {
        [PUBLICATION_STATUS_FIELD_ID]: 'Draft',
        [F.publishedDate.id]: undefined
      },
      'rec2'
    )
    expect(toGrantReports([badDraft])).toEqual([])
  })

  it('returns an empty list when no report is Live', () => {
    expect(toGrantReports([])).toEqual([])
  })

  it('fails the whole set and lists every bad report', () => {
    const result = toGrantReports([
      liveReport({ [F.publishedDate.id]: undefined }, 'rec1'),
      liveReport(),
      liveReport({ [F.projectId.id]: undefined }, 'rec3')
    ])
    const error = expectError(result)
    expect(error.message).toMatch(/^2 report\(s\) cannot be published:\n/)
    expect(error.message).toContain('(ID: rec1)')
    expect(error.message).toContain('(ID: rec3)')
  })

  it('counts a report with several problems once, listing each problem', () => {
    const result = toGrantReports([
      liveReport({
        [F.publishedDate.id]: undefined,
        [F.projectId.id]: undefined
      })
    ])
    const error = expectError(result)
    expect(error.message).toMatch(/^1 report\(s\) cannot be published:\n/)
    expect(error.message.match(/^ {2}- /gm)).toHaveLength(2)
  })

  it('sorts by project name, then report type and number, independent of input order', () => {
    const result = toGrantReports([
      liveReport({ [F.projectName.id]: ['Zeta'] }, 'recZ'),
      liveReport({ [F.reportType.id]: ['Final Report'] }, 'recF'),
      liveReport({ [F.reportNumber.id]: [2] }, 'recB'),
      liveReport({ [F.reportNumber.id]: [1] }, 'recA')
    ])
    expect(idsOf(result)).toEqual(['recA', 'recB', 'recF', 'recZ'])
  })

  it('keeps the reports of two grants with the same name apart', () => {
    const otherGrant = 'recUSF6jZiBVoqG00'
    const result = toGrantReports([
      liveReport({ [F.reportNumber.id]: [1] }, 'recA1'),
      liveReport(
        { [F.grantRecord.id]: [otherGrant], [F.reportNumber.id]: [2] },
        'recB2'
      ),
      liveReport({ [F.reportNumber.id]: [2] }, 'recA2'),
      liveReport(
        { [F.grantRecord.id]: [otherGrant], [F.reportNumber.id]: [1] },
        'recB1'
      )
    ])
    expect(idsOf(result)).toEqual(['recB1', 'recB2', 'recA1', 'recA2'])
  })
})

describe('keepReportsOfPublishedGrants', () => {
  const OTHER_GRANT_ID = 'recUSF6jZiBVoqG02'

  it('leaves out the reports of other grants, before any check', () => {
    const records = [
      liveReport({}, 'rec1'),
      liveReport(
        { [F.grantRecord.id]: [OTHER_GRANT_ID], [F.publishedDate.id]: 'x' },
        'rec2'
      ),
      liveReport({ [F.grantRecord.id]: undefined }, 'rec3'),
      liveReport({}, 'rec4')
    ]
    const kept = keepReportsOfPublishedGrants(records, new Set([GRANT_ID]))
    expect(kept.map(({ id }) => id)).toEqual(['rec1', 'rec4'])
  })

  it('leaves out every report when no grant is published', () => {
    expect(keepReportsOfPublishedGrants([liveReport()], new Set())).toEqual([])
  })
})

describe('isLiveReport', () => {
  it('matches the Live status exactly', () => {
    expect(isLiveReport(liveReport())).toBe(true)
    expect(
      isLiveReport(liveReport({ [PUBLICATION_STATUS_FIELD_ID]: 'live' }))
    ).toBe(false)
  })
})

describe('findHiddenReportFields', () => {
  const allIds = Object.values(REPORT_FIELDS).map(({ id }) => id)

  it('returns nothing when every report field is visible', () => {
    expect(findHiddenReportFields(allIds)).toEqual([])
  })

  it('names each hidden field', () => {
    const visible = allIds.filter((id) => id !== F.license.id)
    expect(findHiddenReportFields(visible)).toEqual(['Public License'])
  })
})

describe('reportFieldIdsToFetch', () => {
  it('fetches every report field plus the status, which is never written', () => {
    const ids = reportFieldIdsToFetch()
    expect(ids).toContain(PUBLICATION_STATUS_FIELD_ID)
    expect(ids).toHaveLength(Object.keys(REPORT_FIELDS).length + 1)
  })
})

describe('linkReportsToGrantees', () => {
  const OTHER_GRANT_ID = 'recdUkEFGFR3970nG'

  function unlinked(
    overrides: Partial<UnlinkedGrantReport> = {}
  ): UnlinkedGrantReport {
    return {
      id: 'recReport0000001',
      grantId: GRANT_ID,
      projectId: PROJECT_ID,
      projectName: 'Gib',
      reportType: 'Interim Report',
      reportNumber: 1,
      publishedDate: '2026-11-15',
      reportingPeriodStart: '2026-05-01',
      reportingPeriodEnd: '2026-10-31',
      summary: 'Summary',
      progressOnObjectives: 'Progress',
      whoBenefits: 'Merchants',
      outputs: 'A library',
      whatsNext: 'The final report',
      license: 'Apache-2.0',
      outputTypes: ['Software or code'],
      interledgerTechnologies: ['Open Payments'],
      images: [],
      ...overrides
    }
  }

  const context = {
    grantees: [
      { slug: 'gib', grantIds: [OTHER_GRANT_ID, GRANT_ID] },
      { slug: 'chimoney', grantIds: [] }
    ]
  }

  it('adds the grantee slug', () => {
    expect(linkReportsToGrantees([unlinked()], context)).toEqual([
      { ...unlinked(), granteeSlug: 'gib' }
    ])
  })

  it('passes with no reports', () => {
    expect(linkReportsToGrantees([], { grantees: [] })).toEqual([])
  })

  it('fails when no grantee owns the grant', () => {
    const result = linkReportsToGrantees([unlinked()], {
      ...context,
      grantees: [{ slug: 'chimoney', grantIds: [] }]
    })
    expect(result).toBeInstanceOf(Error)
    expect((result as Error).message).toContain(
      `grant ${GRANT_ID}: expected exactly one grantee in Grantees, found 0`
    )
  })

  it('fails when two grantees list the same grant', () => {
    const result = linkReportsToGrantees([unlinked()], {
      ...context,
      grantees: [
        { slug: 'gib', grantIds: [GRANT_ID] },
        { slug: 'chimoney', grantIds: [GRANT_ID] }
      ]
    })
    expect((result as Error).message).toContain('found 2')
  })

  it('names the report that cannot be placed', () => {
    const result = linkReportsToGrantees([unlinked()], {
      grantees: []
    })
    expect((result as Error).message).toContain(
      'Report Gib Interim Report 1 (ID: recReport0000001)'
    )
  })

  it('lists every report that cannot be placed', () => {
    const result = linkReportsToGrantees(
      [unlinked(), unlinked({ id: 'recReport0000002', reportNumber: 2 })],
      { grantees: [{ slug: 'chimoney', grantIds: [] }] }
    )
    expect((result as Error).message).toMatch(/^2 report\(s\) cannot be placed/)
  })

  it('lists shared URLs even when a report cannot be placed', () => {
    const message = expectError(
      linkReportsToGrantees(
        [
          unlinked(),
          unlinked({ id: 'recReport0000002' }),
          unlinked({
            id: 'recReport0000003',
            grantId: 'recNoGrant0000000',
            projectId: '20260599'
          })
        ],
        context
      )
    ).message
    expect(message).toContain('1 report(s) cannot be placed')
    expect(message).toContain('1 report URL(s) used twice')
  })

  it('fails when two reports would share a URL, naming both', () => {
    const result = linkReportsToGrantees(
      [unlinked(), unlinked({ id: 'recReport0000002' })],
      context
    )
    expect((result as Error).message).toContain(
      'grant 20260504, Interim Report 1 is used by recReport0000001, recReport0000002'
    )
  })

  it('places an interim and a final report with the same number apart', () => {
    const result = linkReportsToGrantees(
      [
        unlinked(),
        unlinked({ id: 'recReport0000002', reportType: 'Final Report' })
      ],
      context
    )
    expect(result).not.toBeInstanceOf(Error)
  })

  it('places reports of two grants of one grantee apart', () => {
    const result = linkReportsToGrantees(
      [
        unlinked(),
        unlinked({
          id: 'recReport0000002',
          grantId: OTHER_GRANT_ID,
          projectId: '20260505'
        })
      ],
      context
    )
    expect(result).not.toBeInstanceOf(Error)
  })
})
