/**
 * Test helper: Strapi models read from the real schema JSON, so fixtures
 * exercise the fields as the CMS declares them.
 */
import { readFileSync } from 'node:fs'
import path from 'node:path'
import type { Model } from '../utils/documentSchema'

const SRC_DIR = path.join(__dirname, '..')

/**
 * Plugin models have no file here, so a media value is passed through
 * untouched. At runtime Strapi does return the upload file model and its
 * strings are normalized too, as before INTORG-1300: its file `url` never
 * gains a slash, and a save reads only the media `id`. Any other unknown uid
 * throws, so a typo in a fixture fails loudly.
 */
export function getSchemaModel(uid: string): Model | undefined {
  if (uid.startsWith('plugin::')) return undefined
  const contentType = uid.match(/^api::([\w-]+)\.\1$/)?.[1]
  const file = contentType
    ? `api/${contentType}/content-types/${contentType}/schema.json`
    : `components/${uid.replace('.', '/')}.json`
  const { attributes } = JSON.parse(
    readFileSync(path.join(SRC_DIR, file), 'utf8')
  )
  return {
    uid,
    modelType: contentType ? 'contentType' : 'component',
    attributes
  }
}
