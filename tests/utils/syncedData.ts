/**
 * Data that the Sessionize and Airtable sync jobs commit, read the way the
 * site reads it. Tests compare pages with it, so a sync that changes the data
 * changes the expected values too.
 */
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import granteeProfiles from '../../src/data/airtable/grantee-profiles.json' with { type: 'json' }
import granteeRecords from '../../src/data/airtable/grantee-data.json' with { type: 'json' }
import type { GranteeProfile } from '../../src/types/airtable'
import type { SessionizeSpeaker } from '../../src/types/summit'

const SESSIONIZE_DIR = path.resolve('src/data/sessionize')
const SPEAKERS_FILE = /^(\d{4})-speakers\.json$/

/** Summit years that have a committed speakers file, oldest first. */
export function speakerYears(): string[] {
  return readdirSync(SESSIONIZE_DIR)
    .flatMap((file) => SPEAKERS_FILE.exec(file)?.[1] ?? [])
    .sort()
}

export function speakersForYear(year: string): SessionizeSpeaker[] {
  const file = path.join(SESSIONIZE_DIR, `${year}-speakers.json`)
  return JSON.parse(readFileSync(file, 'utf8')) as SessionizeSpeaker[]
}

/** A grant as the directory shows it. */
export interface ListedProject {
  id: string
  name: string
  program: string
}

/**
 * Projects with a name. `toGranteeProject` (src/utils/main/grantee.ts) drops
 * a record without one, so the directory never shows it.
 */
export function listedProjects(): ListedProject[] {
  return granteeRecords.flatMap(({ id, fields }) => {
    const record: Record<string, unknown> = fields
    const name = String(record['Project Name'] ?? '').trim()
    const program = String(record['Secondary Grant Program Name'] ?? '').trim()
    return name ? [{ id, name, program }] : []
  })
}

/** A grantee and the listed projects it owns. */
export interface ListedGrantee {
  name: string
  projects: ListedProject[]
}

/**
 * Grantees that own at least one listed project, as `buildGranteeDirectory`
 * groups them. A grantee with no listed project is not in the directory.
 */
export function listedGrantees(): ListedGrantee[] {
  const projectsById = new Map(
    listedProjects().map((project) => [project.id, project])
  )
  return (granteeProfiles as Pick<GranteeProfile, 'name' | 'grantIds'>[])
    .map((profile) => ({
      name: profile.name.trim(),
      projects: profile.grantIds.flatMap((id) => projectsById.get(id) ?? [])
    }))
    .filter((grantee) => grantee.projects.length > 0)
}
