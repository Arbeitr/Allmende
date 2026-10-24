import type { Block } from 'payload'
import { ID_PATTERN } from './shared'

export const BrandColorBlock: Block = {
  slug: 'brandColor',
  interfaceName: 'BrandColorInlineBlock',
  labels: { singular: 'Brand Color', plural: 'Brand Colors' },
  admin: {
    components: {
      Label: '/components/admin/BrandColorBlockLabel#BrandColorBlockLabel',
    },
  },
  fields: [
    {
      name: 'palette',
      type: 'relationship',
      relationTo: 'color-palettes',
      required: true,
      maxDepth: 0,
      admin: { hidden: true },
    },
    {
      name: 'colorId',
      type: 'text',
      required: true,
      label: 'Color',
      validate: (value: string | null | undefined) =>
        value && ID_PATTERN.test(value) ? true : 'Please pick a color',
      admin: {
        components: {
          Field: '/components/admin/BrandColorPicker#BrandColorPicker',
        },
      },
    },
  ],
}
