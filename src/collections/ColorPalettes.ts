import type { CollectionConfig } from 'payload'

export const ColorPalettes: CollectionConfig = {
  slug: 'color-palettes',
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'type', 'createdAt'],
    description: 'Brand color definitions',
  },
  access: {
    read: () => true,
    create: ({ req }) => ['admin', 'editor'].includes(req.user?.role || ''),
    update: ({ req }) => ['admin', 'editor'].includes(req.user?.role || ''),
    delete: ({ req }) => req.user?.role === 'admin',
  },
  fields: [
    {
      name: 'name',
      type: 'text',
      required: true,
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
            description: 'e.g., "Brand Blue", "Primary 500"',
          },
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
      name: 'brand',
      type: 'relationship',
      relationTo: 'brands',
      label: 'Brand',
    },
  ],
}
