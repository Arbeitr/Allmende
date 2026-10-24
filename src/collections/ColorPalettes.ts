import type { CollectionConfig } from 'payload'
import { appendCopyOnDuplicate } from '@/lib/hooks/appendCopyOnDuplicate'
import { assetScopedRead } from '@/lib/access/brand-access'

export const ColorPalettes: CollectionConfig = {
  slug: 'color-palettes',
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'type', 'createdAt'],
    description: 'Brand color definitions',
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
      label: 'Palette Name',
      admin: {
        description: 'e.g., "Primary Colors", "Secondary Colors", "Neutral Tones"',
      },
    },
    {
      name: 'type',
      type: 'select',
      required: true,
      options: [
        { label: 'Primary', value: 'primary' },
        { label: 'Secondary', value: 'secondary' },
        { label: 'Accent', value: 'accent' },
        { label: 'Neutral', value: 'neutral' },
        { label: 'Semantic', value: 'semantic' },
      ],
    },
    {
      name: 'description',
      type: 'textarea',
      label: 'Description',
      admin: {
        description: 'When and how to use this palette',
      },
    },
    {
      name: 'colorRatioGuidelines',
      type: 'richText',
      label: 'Color Ratio Guidelines',
      admin: {
        description: 'Recommended proportions (e.g., 60-30-10 rule)',
      },
    },
    {
      name: 'colorOnPhotography',
      type: 'richText',
      label: 'Color on Photography',
      admin: {
        description: 'Guidelines for overlays, tints, and filters on images',
      },
    },
    {
      name: 'colors',
      type: 'array',
      required: true,
      minRows: 1,
      label: 'Colors',
      fields: [
        {
          name: 'name',
          type: 'text',
          required: true,
          label: 'Color Name',
          admin: {
            description: 'e.g., "Brand Blue", "Hessen-Blau 500"',
          },
        },
        {
          name: 'shade',
          type: 'select',
          label: 'Shade Level',
          admin: {
            description: 'Position in shade scale (100=lightest, 900=darkest)',
          },
          options: [
            { label: '100 (Lightest)', value: '100' },
            { label: '200', value: '200' },
            { label: '300', value: '300' },
            { label: '400', value: '400' },
            { label: '500 (Base)', value: '500' },
            { label: '600', value: '600' },
            { label: '700', value: '700' },
            { label: '800', value: '800' },
            { label: '900 (Darkest)', value: '900' },
          ],
        },
        {
          name: 'hex',
          type: 'text',
          required: true,
          label: 'Hex Value',
          admin: {
            description: 'e.g., #0066CC',
          },
          validate: (value: string | null | undefined) => {
            if (!value) return true
            const hexRegex = /^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/
            if (!hexRegex.test(value)) {
              return 'Please enter a valid hex color (e.g., #0066CC)'
            }
            return true
          },
        },
        {
          name: 'rgb',
          type: 'text',
          label: 'RGB Value',
          admin: {
            description: 'e.g., rgb(0, 102, 204)',
          },
        },
        {
          name: 'cmyk',
          type: 'text',
          label: 'CMYK Value',
          admin: {
            description: 'For print: e.g., cmyk(100, 50, 0, 20)',
          },
        },
        {
          name: 'pantone',
          type: 'text',
          label: 'Pantone Code',
          admin: {
            description: 'e.g., Pantone 2728 C',
          },
        },
        {
          name: 'colorRatio',
          type: 'number',
          label: 'Suggested Usage %',
          min: 0,
          max: 100,
          admin: {
            description: 'Recommended percentage of this color in designs',
          },
        },
        {
          name: 'usage',
          type: 'textarea',
          label: 'Usage Guidelines',
          admin: {
            description: 'When to use this color',
          },
        },
        {
          name: 'contrastColor',
          type: 'text',
          label: 'Contrast Color',
          admin: {
            description: 'Recommended text color for accessibility (e.g., #FFFFFF)',
          },
        },
      ],
    },
    {
      name: 'accessiblePairs',
      type: 'array',
      label: 'Accessible Color Pairs',
      admin: {
        description: 'Pre-approved color combinations that meet WCAG requirements',
      },
      fields: [
        {
          name: 'foregroundColor',
          type: 'text',
          required: true,
          label: 'Foreground (Text) Color',
          admin: {
            description: 'Hex value for text/icon color',
          },
        },
        {
          name: 'backgroundColor',
          type: 'text',
          required: true,
          label: 'Background Color',
          admin: {
            description: 'Hex value for background',
          },
        },
        {
          name: 'contrastRatio',
          type: 'number',
          label: 'Contrast Ratio',
          admin: {
            description: 'Calculated contrast ratio (e.g., 4.5, 7.0)',
            step: 0.1,
          },
        },
        {
          name: 'wcagLevel',
          type: 'select',
          label: 'WCAG Compliance Level',
          options: [
            { label: 'AA (4.5:1 normal text)', value: 'AA' },
            { label: 'AA Large (3:1 large text)', value: 'AA-large' },
            { label: 'AAA (7:1 enhanced)', value: 'AAA' },
          ],
        },
        {
          name: 'useCase',
          type: 'text',
          label: 'Use Case',
          admin: {
            description: 'e.g., "Headings on light backgrounds", "Button text"',
          },
        },
      ],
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
