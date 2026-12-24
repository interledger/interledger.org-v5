/**
 * Schema types and field checks shared by the save-time walks over a
 * document's data (`documentLinks.ts`, `requiredText.ts`).
 */
import { traverseEntity } from '@strapi/utils'

// `@strapi/utils` doesn't export its schema types, so they are read off
// `traverseEntity`'s own signature.
export type TraverseOptions = Parameters<typeof traverseEntity>[1]
export type Model = TraverseOptions['schema']
export type Attribute = Parameters<
  Parameters<typeof traverseEntity>[0]
>[0]['attribute']

/** Strapi's model lookup: `undefined` for an unknown uid, such as a typo. */
export type GetModel = (uid: string) => Model | undefined

const CKEDITOR_FIELD = 'plugin::ckeditor5.CKEditor'

/**
 * Only `customField` identifies a CKEditor field in both shapes: Strapi
 * rewrites its `type` from `customField` to `richtext` at startup. Field
 * names don't either: `heading`, `source` and `description` are CKEditor in
 * some components and plain in others.
 */
export function isCkeditorField(attribute: Attribute): boolean {
  return attribute?.customField === CKEDITOR_FIELD
}
