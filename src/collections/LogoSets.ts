import type { CollectionConfig } from 'payload'

export const LogoSets: CollectionConfig = {
  slug: 'logo-sets',
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'variant', 'format'],
    description: 'Brand logo variations and usage',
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
      label: 'Logo Name',
      admin: {
        description: 'e.g., "Primary Logo", "Monochrome Logo", "Icon Only"',
      },
    },
    {
      name: 'variant',
      type: 'select',
      required: true,
      options: [
        { label: 'Primary', value: 'primary' },
        { label: 'Secondary', value: 'secondary' },
        { label: 'Icon/Mark', value: 'icon' },
        { label: 'Wordmark', value: 'wordmark' },
        { label: 'Horizontal', value: 'horizontal' },
        { label: 'Vertical/Stacked', value: 'vertical' },
        { label: 'Monochrome', value: 'monochrome' },
        { label: 'Reversed', value: 'reversed' },
      ],
    },
    {
      name: 'format',
      type: 'select',
      required: true,
      options: [
        { label: 'Full Color', value: 'full-color' },
        { label: 'Black', value: 'black' },
        { label: 'White', value: 'white' },
        { label: 'Single Color', value: 'single-color' },
      ],
    },
    {
      name: 'files',
      type: 'group',
      label: 'Logo Files',
      fields: [
        {
          name: 'svg',
          type: 'upload',
          relationTo: 'media',
          label: 'SVG (Vector)',
          admin: {
            description: 'Preferred format for web and scaling',
          },
        },
        {
          name: 'png',
          type: 'upload',
          relationTo: 'media',
          label: 'PNG (Transparent)',
        },
        {
          name: 'jpg',
          type: 'upload',
          relationTo: 'media',
          label: 'JPG (With Background)',
        },
        {
          name: 'eps',
          type: 'upload',
          relationTo: 'media',
          label: 'EPS (Print)',
          admin: {
            description: 'For print production use',
          },
        },
        {
          name: 'pdf',
          type: 'upload',
          relationTo: 'media',
          label: 'PDF (Print)',
        },
      ],
    },
    {
      name: 'dimensions',
      type: 'group',
      label: 'Dimensions & Specifications',
      fields: [
        {
          name: 'minWidth',
          type: 'text',
          label: 'Minimum Width',
          admin: {
            description: 'Smallest size the logo should be displayed (e.g., "100px")',
          },
        },
        {
          name: 'clearSpace',
          type: 'text',
          label: 'Clear Space',
          admin: {
            description: 'Minimum space around logo (e.g., "1x logo height")',
          },
        },
        {
          name: 'aspectRatio',
          type: 'text',
          label: 'Aspect Ratio',
          admin: {
            description: 'e.g., "16:9", "1:1", "4:3"',
          },
        },
      ],
    },
    {
      name: 'usage',
      type: 'group',
      label: 'Usage Guidelines',
      fields: [
        {
          name: 'description',
          type: 'richText',
          label: 'When to Use',
        },
        {
          name: 'donts',
          type: 'array',
          label: "Don'ts",
          admin: {
            description: 'What NOT to do with this logo',
          },
          fields: [
            {
              name: 'rule',
              type: 'text',
              required: true,
              admin: {
                description: 'e.g., "Do not stretch or distort"',
              },
            },
            {
              name: 'example',
              type: 'upload',
              relationTo: 'media',
              label: 'Bad Example Image',
            },
          ],
        },
        {
          name: 'backgroundColors',
          type: 'array',
          label: 'Approved Background Colors',
          fields: [
            {
              name: 'color',
              type: 'text',
              required: true,
              label: 'Color (hex)',
            },
            {
              name: 'name',
              type: 'text',
              label: 'Color Name',
            },
          ],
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
