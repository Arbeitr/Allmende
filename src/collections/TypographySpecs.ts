import type { CollectionConfig } from 'payload'
import { appendCopyOnDuplicate } from '@/lib/hooks/appendCopyOnDuplicate'
import { assetScopedRead } from '@/lib/access/brand-access'

export const TypographySpecs: CollectionConfig = {
  slug: 'typography-specs',
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'category', 'fontFamily'],
    description: 'Brand typography definitions',
    group: 'Assets',
  },
  access: {
    read: assetScopedRead,
    create: ({ req }) => ['admin', 'sub-admin', 'creator'].includes(req.user?.role || ''),
    update: ({ req }) => ['admin', 'sub-admin', 'creator'].includes(req.user?.role || ''),
    delete: ({ req }) => {
      if (!req.user) return false
      if (req.user.role === 'admin') return true
      if (['sub-admin', 'creator'].includes(req.user.role || ''))
        return { createdBy: { equals: req.user.id } }
      return false
    },
  },
  hooks: {
    beforeChange: [
      async ({ req, data, operation }) => {
        if (operation === 'create' && req.user) data.createdBy = req.user.id
        return data
      },
    ],
  },
  fields: [
    {
      name: 'name',
      type: 'text',
      required: true,
      hooks: { beforeDuplicate: [appendCopyOnDuplicate] },
      label: 'Typography Style Name',
      admin: {
        description: 'e.g., "Heading 1", "Body Text", "Caption"',
      },
    },
    {
      name: 'category',
      type: 'select',
      required: true,
      options: [
        { label: 'Heading', value: 'heading' },
        { label: 'Sub-heading', value: 'subheading' },
        { label: 'Body', value: 'body' },
        { label: 'Display', value: 'display' },
        { label: 'UI', value: 'ui' },
        { label: 'Caption', value: 'caption' },
      ],
    },
    {
      name: 'fontFamily',
      type: 'text',
      required: true,
      label: 'Font Family',
      admin: {
        description: 'e.g., "Inter", "Playfair Display"',
      },
    },
    {
      name: 'fallbackFonts',
      type: 'array',
      label: 'Fallback Fonts',
      admin: {
        description: 'System fonts to use if primary font is unavailable',
      },
      fields: [
        {
          name: 'fontName',
          type: 'text',
          required: true,
          label: 'Font Name',
          admin: {
            description: 'e.g., "Arial", "Helvetica", "sans-serif"',
          },
        },
      ],
    },
    {
      name: 'fontFile',
      type: 'upload',
      relationTo: 'media',
      label: 'Font File',
      admin: {
        description: 'Upload the font file (WOFF2, WOFF, TTF, OTF)',
      },
    },
    {
      name: 'googleFontUrl',
      type: 'text',
      label: 'Google Fonts URL',
      admin: {
        description: 'Alternative: Link to Google Fonts embed URL',
      },
    },
    {
      name: 'weights',
      type: 'array',
      label: 'Font Weights',
      fields: [
        {
          name: 'weight',
          type: 'select',
          required: true,
          options: [
            { label: 'Thin (100)', value: '100' },
            { label: 'Extra Light (200)', value: '200' },
            { label: 'Light (300)', value: '300' },
            { label: 'Regular (400)', value: '400' },
            { label: 'Medium (500)', value: '500' },
            { label: 'Semi Bold (600)', value: '600' },
            { label: 'Bold (700)', value: '700' },
            { label: 'Extra Bold (800)', value: '800' },
            { label: 'Black (900)', value: '900' },
          ],
        },
        {
          name: 'fontFile',
          type: 'upload',
          relationTo: 'media',
          label: 'Weight-Specific Font File',
        },
      ],
    },
    {
      name: 'styles',
      type: 'group',
      label: 'Style Specifications',
      fields: [
        {
          name: 'fontSize',
          type: 'text',
          label: 'Font Size',
          admin: {
            description: 'e.g., "16px", "1.5rem", "clamp(1rem, 2vw, 2rem)"',
          },
        },
        {
          name: 'lineHeight',
          type: 'text',
          label: 'Line Height',
          admin: {
            description: 'e.g., "1.5", "24px"',
          },
        },
        {
          name: 'letterSpacing',
          type: 'text',
          label: 'Letter Spacing',
          admin: {
            description: 'e.g., "0.02em", "1px"',
          },
        },
        {
          name: 'textTransform',
          type: 'select',
          label: 'Text Transform',
          options: [
            { label: 'None', value: 'none' },
            { label: 'Uppercase', value: 'uppercase' },
            { label: 'Lowercase', value: 'lowercase' },
            { label: 'Capitalize', value: 'capitalize' },
          ],
        },
      ],
    },
    {
      name: 'pairingRules',
      type: 'richText',
      label: 'Font Pairing Rules',
      admin: {
        description: 'Guidelines for combining this font with others',
      },
    },
    {
      name: 'accessibilityNotes',
      type: 'richText',
      label: 'Accessibility Notes',
      admin: {
        description: 'Minimum sizes, readability considerations, and WCAG guidance',
      },
    },
    {
      name: 'usage',
      type: 'richText',
      label: 'Usage Guidelines',
      admin: {
        description: 'When and how to use this typography style',
      },
    },
    {
      name: 'brand',
      type: 'relationship',
      relationTo: 'brands',
      label: 'Brand',
    },
    {
      name: 'isPrivate',
      type: 'checkbox',
      label: 'Private (hide from external/anonymous users)',
      defaultValue: false,
      admin: {
        position: 'sidebar',
      },
      access: {
        update: ({ req }) => ['admin', 'sub-admin', 'creator'].includes(req.user?.role || ''),
      },
    },
    {
      name: 'createdBy',
      type: 'relationship',
      relationTo: 'users',
      label: 'Created By',
      admin: { readOnly: true },
    },
  ],
}
