import type { CollectionConfig } from 'payload'
import { brandScopedRead } from '@/lib/access/brand-access'

export const LogoSets: CollectionConfig = {
  slug: 'logo-sets',
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'variant', 'format'],
    description: 'Brand logo variations and usage',
    group: 'Assets',
  },
  access: {
    read: brandScopedRead,
    create: ({ req }) => ['admin', 'creator'].includes(req.user?.role || ''),
    update: ({ req }) => ['admin', 'creator'].includes(req.user?.role || ''),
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
      name: 'construction',
      type: 'group',
      label: 'Logo Construction',
      admin: {
        description: 'Technical specifications for logo construction',
      },
      fields: [
        {
          name: 'constructionImage',
          type: 'upload',
          relationTo: 'media',
          label: 'Construction Grid Image',
          admin: {
            description: 'Image showing logo grid, proportions, and construction',
          },
        },
        {
          name: 'clearSpaceRatio',
          type: 'number',
          label: 'Clear Space Ratio',
          admin: {
            description:
              'Multiplier of logo height for minimum clear space (e.g., 0.5 = half logo height)',
            step: 0.1,
          },
        },
        {
          name: 'clearSpaceImage',
          type: 'upload',
          relationTo: 'media',
          label: 'Clear Space Diagram',
          admin: {
            description: 'Visual showing clear space requirements',
          },
        },
      ],
    },
    {
      name: 'dimensions',
      type: 'group',
      label: 'Dimensions & Specifications',
      fields: [
        {
          name: 'minimumSize',
          type: 'group',
          label: 'Minimum Size',
          fields: [
            {
              name: 'width',
              type: 'number',
              label: 'Minimum Width',
              admin: {
                description: 'Smallest width the logo should be displayed',
              },
            },
            {
              name: 'height',
              type: 'number',
              label: 'Minimum Height',
              admin: {
                description: 'Smallest height the logo should be displayed',
              },
            },
            {
              name: 'unit',
              type: 'select',
              label: 'Unit',
              defaultValue: 'px',
              options: [
                { label: 'Pixels (px)', value: 'px' },
                { label: 'Millimeters (mm)', value: 'mm' },
                { label: 'Inches (in)', value: 'in' },
              ],
            },
          ],
        },
        {
          name: 'clearSpace',
          type: 'text',
          label: 'Clear Space (Legacy)',
          admin: {
            description: 'Text description of minimum space around logo',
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
      name: 'responsiveVersions',
      type: 'array',
      label: 'Responsive Versions',
      admin: {
        description: 'Size-specific logo variants for different contexts',
      },
      fields: [
        {
          name: 'name',
          type: 'text',
          required: true,
          label: 'Version Name',
          admin: {
            description: 'e.g., "Mobile", "Favicon", "Large Print"',
          },
        },
        {
          name: 'file',
          type: 'upload',
          relationTo: 'media',
          required: true,
          label: 'Logo File',
        },
        {
          name: 'minWidth',
          type: 'number',
          label: 'Min Viewport/Size (px)',
        },
        {
          name: 'maxWidth',
          type: 'number',
          label: 'Max Viewport/Size (px)',
        },
        {
          name: 'context',
          type: 'select',
          label: 'Use Context',
          options: [
            { label: 'Web - Desktop', value: 'web-desktop' },
            { label: 'Web - Mobile', value: 'web-mobile' },
            { label: 'App Icon', value: 'app-icon' },
            { label: 'Social Media', value: 'social' },
            { label: 'Print - Small', value: 'print-small' },
            { label: 'Print - Large', value: 'print-large' },
            { label: 'Signage', value: 'signage' },
          ],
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
          name: 'dos',
          type: 'array',
          label: 'Dos',
          admin: {
            description: 'Correct ways to use this logo',
          },
          fields: [
            {
              name: 'rule',
              type: 'text',
              required: true,
              admin: {
                description: 'e.g., "Use on plain, uncluttered backgrounds"',
              },
            },
            {
              name: 'example',
              type: 'upload',
              relationTo: 'media',
              label: 'Good Example Image',
            },
          ],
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
      name: 'cobrandingGuidelines',
      type: 'richText',
      label: 'Co-Branding Guidelines',
      admin: {
        description: 'Rules for placing this logo alongside partner logos',
      },
    },
    {
      name: 'subdivisionVariants',
      type: 'array',
      label: 'Subdivision Variants',
      admin: {
        description:
          'Logo variants for different countries, regions, or divisions — same base logo with different subtext or localization',
      },
      fields: [
        {
          name: 'name',
          type: 'text',
          required: true,
          label: 'Variant Name',
          admin: {
            description: 'e.g., "Germany", "Asia Pacific", "Pro Division"',
          },
        },
        {
          name: 'description',
          type: 'textarea',
          label: 'Description',
          admin: {
            description: 'When and where to use this variant',
          },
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
            },
            {
              name: 'pdf',
              type: 'upload',
              relationTo: 'media',
              label: 'PDF (Print)',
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
