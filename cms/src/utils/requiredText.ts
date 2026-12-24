/**
 * The save-time check that a required text field still has text once it is
 * exported. The export drops trailing line breaks (INTORG-1333), so a field
 * the editor filled with only a line break would save, then reach the site
 * empty and fail the build. This check rejects it at save instead, on the
 * field, with a message that says what to do.
 */
import { traverseEntity, type errors } from '@strapi/utils'
import {
  SerializerFieldError,
  toValidationError,
  type FieldError
} from './contentValidation'
import {
  isCkeditorField,
  type Attribute,
  type GetModel,
  type Model,
  type TraverseOptions
} from './documentSchema'
import { isBlankRichText, VERBATIM_BLOCK_COMPONENTS } from './mdx'

export const BLANK_REQUIRED_TEXT_MESSAGE =
  "This field is required, and line breaks or spaces on their own don't count as text. Enter some text."

/**
 * A field shown only under a condition, such as the Report Text fields that
 * depend on `textType`. Strapi skips a hidden one's `required` rule, so this
 * check leaves all of them, and everything inside them (a hidden `buttonCta`
 * and its `text`), to the block's own validation, which knows which one is
 * showing (the report-section serializer).
 */
function isConditional(attribute: Attribute): boolean {
  return Boolean(
    (attribute as { conditions?: { visible?: unknown } } | undefined)
      ?.conditions?.visible
  )
}

/** Text an export would leave empty: whitespace, plus `<br>` in rich text. */
function exportsAsBlank(value: string, attribute: Attribute): boolean {
  return isCkeditorField(attribute)
    ? isBlankRichText(value)
    : value.trim() === ''
}

/** `content.0.items.1.answer` → `['content', 0, 'items', 1, 'answer']`. */
function toFieldPath(rawPath: string): FieldError['path'] {
  return rawPath
    .split('.')
    .map((segment) => (/^\d+$/.test(segment) ? Number(segment) : segment))
}

/**
 * Returns a `ValidationError` naming every required text field, at any depth,
 * whose value exports as empty, or `undefined` when there is none. Only the
 * fields the data carries are checked, so a partial update is judged on what
 * it changes; a missing value is left to Strapi's own `required` rule.
 */
export async function validateRequiredTextInDocumentData(
  data: unknown,
  schema: Model | undefined,
  getModel: GetModel
): Promise<errors.ValidationError | undefined> {
  if (!schema || data == null) return undefined

  const fieldErrors: FieldError[] = []
  await traverseEntity(
    ({ key, value, attribute, path, schema: owner }, { remove }) => {
      // Removing the key from the walk's own copy skips its subtree; the
      // saved data is untouched.
      if (isConditional(attribute)) return remove(key)
      if (VERBATIM_BLOCK_COMPONENTS.has(owner.uid)) return
      if (typeof value !== 'string' || !attribute?.required) return
      if (!exportsAsBlank(value, attribute)) return
      fieldErrors.push({
        path: toFieldPath(path.rawWithIndices ?? path.raw ?? ''),
        message: BLANK_REQUIRED_TEXT_MESSAGE
      })
    },
    { schema, getModel: getModel as TraverseOptions['getModel'] },
    data as Parameters<typeof traverseEntity>[2]
  )
  return fieldErrors.length > 0
    ? toValidationError(new SerializerFieldError(fieldErrors))
    : undefined
}
