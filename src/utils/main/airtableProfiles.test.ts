import { describe, expect, it } from 'vitest'
import type { ParsedGranteeProfile, RawTableRecord } from '@/types/airtable'
import {
  PROFILE_FIELDS,
  findHiddenProfileFields,
  keepPublishedGrantees,
  profileFieldIdsToFetch,
  splitThematicTags,
  toGranteeProfile,
  toGranteeProfiles
} from './airtableProfiles'

const CREATED = '2026-10-26T00:00:00.000Z'
const F = PROFILE_FIELDS
const GRANT_ID = 'recUSF6jZiBVoqG01'

// A grantee with the required fields set, as the API returns it (keyed by field ID).
function grantee(
  overrides: Record<string, unknown> = {},
  id = 'recGrantee000001'
): RawTableRecord {
  return {
    id,
    createdTime: CREATED,
    fields: {
      [F.name.id]: 'Gib',
      [F.slug.id]: 'gib',
      [F.granteeType.id]: 'Organisation',
      [F.grants.id]: [GRANT_ID],
      ...overrides
    }
  }
}

function expectParsed(result: unknown): ParsedGranteeProfile {
  expect(result).not.toBeInstanceOf(Error)
  return result as ParsedGranteeProfile
}

function expectError(result: unknown): Error {
  expect(result).toBeInstanceOf(Error)
  return result as Error
}

describe('toGranteeProfile', () => {
  it('maps a grantee with only the required fields, with null for the rest', () => {
    expect(expectParsed(toGranteeProfile(grantee()))).toEqual({
      content: {
        id: 'recGrantee000001',
        name: 'Gib',
        slug: 'gib',
        granteeType: 'Organisation',
        formerlyKnownAs: null,
        description: null,
        country: null,
        website: null,
        socialWeb: null,
        twitter: null,
        linkedIn: null,
        bluesky: null,
        grantIds: [GRANT_ID],
        thematicTags: []
      },
      logoSource: null
    })
  })

  it('maps the optional fields when they are set', () => {
    const { content } = expectParsed(
      toGranteeProfile(
        grantee({
          [F.formerlyKnownAs.id]: 'Old Name\n',
          [F.country.id]: 'Kenya',
          [F.website.id]: ' https://gib.example ',
          [F.socialWeb.id]: 'https://mastodon.social/@gib',
          [F.bluesky.id]: 'https://bsky.app/profile/gib',
          [F.thematicTags.id]: 'Women-led, Payments, Women-led'
        })
      )
    )
    expect(content.formerlyKnownAs).toBe('Old Name')
    expect(content.country).toBe('Kenya')
    expect(content.website).toBe('https://gib.example')
    expect(content.socialWeb).toBe('https://mastodon.social/@gib')
    expect(content.bluesky).toBe('https://bsky.app/profile/gib')
    expect(content.thematicTags).toEqual(['Payments', 'Women-led'])
  })

  it('treats a blank optional text as empty', () => {
    const { content } = expectParsed(
      toGranteeProfile(grantee({ [F.description.id]: '   ' }))
    )
    expect(content.description).toBeNull()
  })

  it('returns the logo as an image source with empty alt text', () => {
    const logo = {
      id: 'attLogo',
      url: 'https://v5.airtableusercontent.com/logo',
      size: 500,
      type: 'image/png'
    }
    const { logoSource } = expectParsed(
      toGranteeProfile(grantee({ [F.logo.id]: [logo] }))
    )
    expect(logoSource).toEqual({
      attachmentId: 'attLogo',
      url: 'https://v5.airtableusercontent.com/logo',
      sizeBytes: 500,
      alt: ''
    })
  })

  it('lists every problem in one error, named by the Airtable field', () => {
    const error = expectError(
      toGranteeProfile(
        grantee({
          [F.slug.id]: 'Café-Gib',
          [F.granteeType.id]: 'Company'
        })
      )
    )
    expect(error.message).toContain('Grantee Gib (ID: recGrantee000001)')
    expect(error.message).toContain(
      '"Slug": expected lowercase letters, numbers and single hyphens'
    )
    expect(error.message).toContain(
      '"Grantee Type": expected Organisation or Individual'
    )
  })

  it('fails on a missing name, and names the grantee by its ID', () => {
    const error = expectError(
      toGranteeProfile(grantee({ [F.name.id]: undefined }))
    )
    expect(error.message).toMatch(/^Grantee recGrantee000001:/)
    expect(error.message).toContain('"Name": expected text, got missing')
  })

  it('rejects slugs a URL segment cannot hold', () => {
    for (const slug of ['', 'gib-', '-gib', 'gib--x', 'gib x', 'GIB', 'gíb']) {
      expectError(toGranteeProfile(grantee({ [F.slug.id]: slug })))
    }
  })

  it('rejects a URL that is not http or https', () => {
    for (const url of ['javascript:alert(1)', 'ftp://gib.example', 'gib', 42]) {
      const error = expectError(
        toGranteeProfile(grantee({ [F.linkedIn.id]: url }))
      )
      expect(error.message).toContain(
        `"LinkedIn": expected an http or https URL, got ${JSON.stringify(url)}`
      )
    }
  })

  it('treats a blank link as empty', () => {
    for (const website of ['', '   ']) {
      const { content } = expectParsed(
        toGranteeProfile(grantee({ [F.website.id]: website }))
      )
      expect(content.website).toBeNull()
    }
  })

  it('rejects optional text of another shape', () => {
    const error = expectError(
      toGranteeProfile(
        grantee({ [F.description.id]: 42, [F.formerlyKnownAs.id]: ['Old'] })
      )
    )
    expect(error.message).toContain('"Description": expected text, got 42')
    expect(error.message).toContain(
      '"Formerly Known As": expected text, got 1 value(s)'
    )
  })

  it('lists an invalid optional value with a missing required one', () => {
    const error = expectError(
      toGranteeProfile(
        grantee({ [F.name.id]: undefined, [F.website.id]: 'gib.example' })
      )
    )
    expect(error.message).toContain('"Name": expected text, got missing')
    expect(error.message).toContain(
      '"Website": expected an http or https URL, got "gib.example"'
    )
    expect(error.message).not.toContain('left out')
  })

  it('rejects grant links that are not record IDs', () => {
    expectError(toGranteeProfile(grantee({ [F.grants.id]: ['Gib 2020'] })))
  })

  it('rejects two files in the logo field', () => {
    const logo = { id: 'a', url: 'https://x', size: 1, type: 'image/png' }
    const error = expectError(
      toGranteeProfile(grantee({ [F.logo.id]: [logo, { ...logo, id: 'b' }] }))
    )
    expect(error.message).toContain('"Logo": expected at most 1 file')
  })
})

describe('splitThematicTags', () => {
  it('splits, trims, removes duplicates and sorts', () => {
    expect(splitThematicTags('Women-led, Payments,Women-led , ')).toEqual([
      'Payments',
      'Women-led'
    ])
  })

  it('accepts a list too, in case the rollup changes to an array', () => {
    expect(splitThematicTags(['B', 'A', 'B'])).toEqual(['A', 'B'])
  })

  it('returns an empty list for a missing value', () => {
    expect(splitThematicTags(undefined)).toEqual([])
  })

  it('returns undefined for a value of another shape', () => {
    expect(splitThematicTags(3)).toBeUndefined()
    expect(splitThematicTags([1])).toBeUndefined()
  })
})

describe('toGranteeProfiles', () => {
  it('sorts by slug', () => {
    const result = toGranteeProfiles([
      grantee({ [F.slug.id]: 'zeta' }, 'recZ'),
      grantee({ [F.slug.id]: 'alpha' }, 'recA')
    ])
    expect(
      (result as ParsedGranteeProfile[]).map(({ content }) => content.slug)
    ).toEqual(['alpha', 'zeta'])
  })

  it('fails on two grantees with the same slug', () => {
    const error = expectError(
      toGranteeProfiles([grantee({}, 'recA'), grantee({}, 'recB')])
    )
    expect(error.message).toContain('Slug "gib" is used by recA, recB')
  })

  it('fails on an empty table, because every grantee is public', () => {
    expect(toGranteeProfiles([])).toBeInstanceOf(Error)
  })

  it('lists every bad grantee', () => {
    const error = expectError(
      toGranteeProfiles([
        grantee({ [F.name.id]: undefined }, 'recA'),
        grantee({ [F.slug.id]: 'ok' }, 'recB'),
        grantee({ [F.slug.id]: 'Bad' }, 'recC')
      ])
    )
    expect(error.message).toMatch(/^2 bad profile\(s\) or shared slug\(s\):\n/)
    expect(error.message).toContain('recA')
    expect(error.message).toContain('recC')
    expect(error.message).not.toContain('recB')
  })

  it('counts a bad grantee and a shared slug together', () => {
    const error = expectError(
      toGranteeProfiles([
        grantee({ [F.name.id]: undefined }, 'recA'),
        grantee({}, 'recB'),
        grantee({}, 'recC')
      ])
    )
    expect(error.message).toMatch(/^2 bad profile\(s\) or shared slug\(s\):\n/)
    expect(error.message).toContain('recA')
    expect(error.message).toContain('Slug "gib" is used by recB, recC')
  })
})

describe('findHiddenProfileFields', () => {
  it('names each hidden field', () => {
    const visible = profileFieldIdsToFetch().filter((id) => id !== F.logo.id)
    expect(findHiddenProfileFields(visible)).toEqual(['Logo'])
    expect(findHiddenProfileFields(profileFieldIdsToFetch())).toEqual([])
  })
})

describe('keepPublishedGrantees', () => {
  const OTHER_GRANT_ID = 'recUSF6jZiBVoqG02'
  const profile = (id: string, grantIds: string[]) =>
    expectParsed(toGranteeProfile(grantee({ [F.grants.id]: grantIds }, id)))

  it('leaves out a grantee with no published grant', () => {
    expect(
      keepPublishedGrantees(
        [profile('recGrantee000001', [OTHER_GRANT_ID])],
        new Set([GRANT_ID])
      )
    ).toEqual([])
  })

  it('keeps only the published grants of a grantee, in order', () => {
    const kept = keepPublishedGrantees(
      [
        profile('recGrantee000001', [OTHER_GRANT_ID, GRANT_ID]),
        profile('recGrantee000002', [OTHER_GRANT_ID])
      ],
      new Set([GRANT_ID])
    )
    expect(kept.map(({ content }) => [content.id, content.grantIds])).toEqual([
      ['recGrantee000001', [GRANT_ID]]
    ])
  })

  it('leaves out every grantee when no grant is published', () => {
    expect(
      keepPublishedGrantees(
        [profile('recGrantee000001', [GRANT_ID])],
        new Set()
      )
    ).toEqual([])
  })
})
