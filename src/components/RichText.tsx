import type { SerializedEditorState } from '@payloadcms/richtext-lexical/lexical'
import type { DefaultNodeTypes, SerializedInlineBlockNode } from '@payloadcms/richtext-lexical'
import {
  RichText as PayloadRichText,
  type JSXConvertersFunction,
} from '@payloadcms/richtext-lexical/react'
import { BrandColorChip } from '@/components/brand/BrandColorChip'
import { isValidId, ID_PATTERN, resolveRelationId } from '@/lib/lexical/brandColor/shared'
import type { BrandColorInlineBlock } from '@/payload-types'

interface RichTextProps {
  content: SerializedEditorState | null | undefined
  className?: string
}

type NodeTypes = DefaultNodeTypes | SerializedInlineBlockNode<BrandColorInlineBlock>

// The page title owns the only h1, so editor-authored h1 headings render as h2
const converters: JSXConvertersFunction<NodeTypes> = ({ defaultConverters }) => ({
  ...defaultConverters,
  heading: ({ node, nodesToJSX }) => {
    const Tag = node.tag === 'h1' ? 'h2' : node.tag
    return <Tag>{nodesToJSX({ nodes: node.children })}</Tag>
  },
  inlineBlocks: {
    brandColor: ({ node }) => {
      const paletteId = resolveRelationId(node.fields.palette)
      const colorId = node.fields.colorId
      if (!isValidId(paletteId) || typeof colorId !== 'string' || !ID_PATTERN.test(colorId)) {
        return null
      }
      return <BrandColorChip paletteId={paletteId} colorId={colorId} />
    },
  },
})

export function RichText({ content, className }: RichTextProps) {
  if (!content) return null

  return (
    <div className={className}>
      <PayloadRichText data={content} converters={converters} />
    </div>
  )
}
