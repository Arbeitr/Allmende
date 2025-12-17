import type { SerializedEditorState } from '@payloadcms/richtext-lexical/lexical'
import {
  RichText as PayloadRichText,
  type JSXConvertersFunction,
} from '@payloadcms/richtext-lexical/react'

interface RichTextProps {
  content: SerializedEditorState | null | undefined
  className?: string
}

export function RichText({ content, className }: RichTextProps) {
  if (!content) return null

  return (
    <div className={className}>
      <PayloadRichText data={content} />
    </div>
  )
}
