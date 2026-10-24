import type { CollectionConfig } from 'payload'
import { assetScopedRead } from '@/lib/access/brand-access'
import { appendCopyOnDuplicate } from '@/lib/hooks/appendCopyOnDuplicate'

export const LayoutSystems: CollectionConfig = {
  slug: 'layout-systems',
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'gridColumns', 'createdAt'],
    description: 'Brand grid systems and layout principles',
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
      label: 'Layout System Name',
      hooks: { beforeDuplicate: [appendCopyOnDuplicate] },
      admin: {
        description: 'z.B. "Web Grid", "Print Grid", "Mobile Layout"',
      },
    },
    {
      name: 'description',
      type: 'richText',
      label: 'Description',
      admin: {
        description: 'Übersicht über das Layoutsystem und seine Anwendung',
      },
    },
    {
      name: 'gridSpecifications',
      type: 'group',
      label: 'Grid Specifications',
      fields: [
        {
          name: 'columns',
          type: 'number',
          label: 'Number of Columns',
          admin: {
            description: 'Anzahl der Spalten (z.B. 12 für Web)',
          },
        },
        {
          name: 'gutterSize',
          type: 'text',
          label: 'Gutter Size',
          admin: {
            description: 'Abstand zwischen Spalten (z.B. "24px", "1.5rem")',
          },
        },
        {
          name: 'marginSize',
          type: 'text',
          label: 'Page Margin',
          admin: {
            description: 'Seitenrand (z.B. "48px", "5%")',
          },
        },
        {
          name: 'maxWidth',
          type: 'text',
          label: 'Max Content Width',
          admin: {
            description: 'Maximale Inhaltsbreite (z.B. "1440px")',
          },
        },
        {
          name: 'gridImage',
          type: 'upload',
          relationTo: 'media',
          label: 'Grid Visualization',
          admin: {
            description: 'Bild zur Visualisierung des Grids',
          },
        },
      ],
    },
    {
      name: 'breakpoints',
      type: 'array',
      label: 'Breakpoints',
      admin: {
        description: 'Responsive Breakpoints für verschiedene Bildschirmgrößen',
      },
      fields: [
        {
          name: 'name',
          type: 'text',
          required: true,
          label: 'Breakpoint Name',
          admin: {
            description: 'z.B. "Mobile", "Tablet", "Desktop", "Large Desktop"',
          },
        },
        {
          name: 'minWidth',
          type: 'number',
          label: 'Min Width (px)',
        },
        {
          name: 'maxWidth',
          type: 'number',
          label: 'Max Width (px)',
        },
        {
          name: 'columns',
          type: 'number',
          label: 'Columns at Breakpoint',
        },
        {
          name: 'gutterSize',
          type: 'text',
          label: 'Gutter at Breakpoint',
        },
        {
          name: 'marginSize',
          type: 'text',
          label: 'Margin at Breakpoint',
        },
      ],
    },
    {
      name: 'spacingScale',
      type: 'array',
      label: 'Spacing Scale',
      admin: {
        description: 'Konsistente Abstände für das Design',
      },
      fields: [
        {
          name: 'name',
          type: 'text',
          required: true,
          label: 'Token Name',
          admin: {
            description: 'z.B. "xs", "sm", "md", "lg", "xl", "2xl"',
          },
        },
        {
          name: 'value',
          type: 'text',
          required: true,
          label: 'Value',
          admin: {
            description: 'z.B. "4px", "0.5rem"',
          },
        },
        {
          name: 'useCase',
          type: 'text',
          label: 'Typical Use Case',
        },
      ],
    },
    {
      name: 'compositionRules',
      type: 'richText',
      label: 'Composition Rules',
      admin: {
        description: 'Regeln für visuelle Komposition und Hierarchie',
      },
    },
    {
      name: 'whiteSpaceGuidelines',
      type: 'richText',
      label: 'White Space Guidelines',
      admin: {
        description: 'Richtlinien für den Einsatz von Weißraum',
      },
    },
    {
      name: 'alignmentRules',
      type: 'richText',
      label: 'Alignment Rules',
      admin: {
        description: 'Regeln für Text- und Elementausrichtung',
      },
    },
    {
      name: 'examples',
      type: 'array',
      label: 'Layout Examples',
      admin: {
        description: 'Beispiele für korrekte Layout-Anwendung',
      },
      fields: [
        {
          name: 'name',
          type: 'text',
          required: true,
          label: 'Example Name',
        },
        {
          name: 'image',
          type: 'upload',
          relationTo: 'media',
          required: true,
          label: 'Example Image',
        },
        {
          name: 'description',
          type: 'textarea',
          label: 'Description',
        },
        {
          name: 'context',
          type: 'select',
          label: 'Context',
          options: [
            { label: 'Website', value: 'website' },
            { label: 'Mobile App', value: 'mobile' },
            { label: 'Print - A4', value: 'print-a4' },
            { label: 'Print - A5', value: 'print-a5' },
            { label: 'Presentation', value: 'presentation' },
            { label: 'Social Media', value: 'social' },
            { label: 'Email', value: 'email' },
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
