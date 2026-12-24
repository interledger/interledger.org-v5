import { trimTrailingLineBreaks } from '../../utils'

export function serialize(block: {
  content: string
  alignment?: string
}): string {
  const alignmentAttr =
    block.alignment && block.alignment !== 'left'
      ? ` alignment="${block.alignment}"`
      : ''
  // content is a CKEditor field, so a trailing <br> is a line break too.
  const content = trimTrailingLineBreaks(block.content ?? '')
  if (!content.trim()) throw new Error('Paragraph block is missing content')
  return `<Paragraph${alignmentAttr}>\n\n${content}\n\n</Paragraph>`
}
