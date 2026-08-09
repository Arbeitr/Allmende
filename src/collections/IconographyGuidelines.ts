import type { CollectionConfig } from 'payload'
import { assetScopedRead } from '@/lib/access/brand-access'

export const IconographyGuidelines: CollectionConfig = {
  slug: 'iconography-guidelines',
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'style', 'strokeWidth', 'createdAt'],
    description: 'Brand icon system specifications',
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
      label: 'Icon Set Name',
      admin: {
        description: 'z.B. "Primäre Icons", "UI Icons", "Social Icons"',
      },
    },
    {
      name: 'style',
      type: 'select',
      required: true,
      label: 'Icon Style',
      options: [
        { label: 'Outline / Stroke', value: 'outline' },
        { label: 'Filled / Solid', value: 'filled' },
        { label: 'Duotone', value: 'duotone' },
        { label: 'Mixed', value: 'mixed' },
      ],
    },
    {
      name: 'description',
      type: 'richText',
      label: 'Description',
      admin: {
        description: 'Allgemeine Beschreibung des Icon-Stils und seiner Anwendung',
      },
    },
    {
      name: 'specifications',
      type: 'group',
      label: 'Technical Specifications',
      fields: [
        {
          name: 'strokeWidth',
          type: 'number',
          label: 'Stroke Width (px)',
          admin: {
            description: 'Standard-Strichstärke für Outline-Icons',
            step: 0.5,
          },
        },
        {
          name: 'cornerRadius',
          type: 'number',
          label: 'Corner Radius (px)',
          admin: {
            description: 'Eckenradius für abgerundete Elemente',
            step: 0.5,
          },
        },
        {
          name: 'gridSize',
          type: 'number',
          label: 'Grid Size (px)',
          admin: {
            description: 'Basis-Rastergröße für Icon-Design (z.B. 24, 32)',
          },
        },
        {
          name: 'padding',
          type: 'number',
          label: 'Icon Padding (px)',
          admin: {
            description: 'Mindestabstand innerhalb des Icon-Containers',
          },
        },
        {
          name: 'opticalAlignment',
          type: 'richText',
          label: 'Optical Alignment Notes',
          admin: {
            description: 'Hinweise zur optischen Ausrichtung',
          },
        },
      ],
    },
    {
      name: 'sizingScale',
      type: 'array',
      label: 'Sizing Scale',
      admin: {
        description: 'Verfügbare Icon-Größen',
      },
      fields: [
        {
          name: 'name',
          type: 'text',
          required: true,
          label: 'Size Name',
          admin: {
            description: 'z.B. "xs", "sm", "md", "lg", "xl"',
          },
        },
        {
          name: 'size',
          type: 'number',
          required: true,
          label: 'Size (px)',
        },
        {
          name: 'strokeWidth',
          type: 'number',
          label: 'Stroke Width Override',
          admin: {
            description: 'Angepasste Strichstärke für diese Größe',
            step: 0.25,
          },
        },
        {
          name: 'useCase',
          type: 'text',
          label: 'Use Case',
          admin: {
            description: 'z.B. "Inline text", "Buttons", "Navigation"',
          },
        },
      ],
    },
    {
      name: 'colorGuidelines',
      type: 'richText',
      label: 'Color Guidelines',
      admin: {
        description: 'Regeln für Icon-Farben in verschiedenen Kontexten',
      },
    },
    {
      name: 'examples',
      type: 'array',
      label: 'Example Icons',
      admin: {
        description: 'Beispiel-Icons zur Veranschaulichung des Stils',
      },
      fields: [
        {
          name: 'name',
          type: 'text',
          required: true,
          label: 'Icon Name',
        },
        {
          name: 'file',
          type: 'upload',
          relationTo: 'media',
          required: true,
          label: 'Icon File (SVG)',
        },
        {
          name: 'category',
          type: 'select',
          label: 'Category',
          options: [
            { label: 'Navigation', value: 'navigation' },
            { label: 'Action', value: 'action' },
            { label: 'Communication', value: 'communication' },
            { label: 'Status', value: 'status' },
            { label: 'Social', value: 'social' },
            { label: 'Other', value: 'other' },
          ],
        },
      ],
    },
    {
      name: 'dos',
      type: 'array',
      label: 'Dos',
      admin: {
        description: 'Richtige Verwendung von Icons',
      },
      fields: [
        {
          name: 'rule',
          type: 'text',
          required: true,
          label: 'Rule',
        },
        {
          name: 'example',
          type: 'upload',
          relationTo: 'media',
          label: 'Example Image',
        },
      ],
    },
    {
      name: 'donts',
      type: 'array',
      label: "Don'ts",
      admin: {
        description: 'Was bei Icons zu vermeiden ist',
      },
      fields: [
        {
          name: 'rule',
          type: 'text',
          required: true,
          label: 'Rule',
        },
        {
          name: 'example',
          type: 'upload',
          relationTo: 'media',
          label: 'Example Image',
        },
      ],
    },
    {
      name: 'affiliationSymbols',
      type: 'group',
      label: 'Zugehörigkeitssymbole',
      admin: {
        description: 'Symbole zur Kennzeichnung lokaler Gruppen und Events',
      },
      fields: [
        {
          name: 'guidelines',
          type: 'richText',
          label: 'Verwendungsrichtlinien',
          admin: {
            description: 'Allgemeine Regeln für den Einsatz von Zugehörigkeitssymbolen',
          },
        },
        {
          name: 'symbols',
          type: 'array',
          label: 'Symbole',
          admin: {
            description: 'Verfügbare Zugehörigkeitssymbole',
          },
          fields: [
            {
              name: 'name',
              type: 'text',
              required: true,
              label: 'Name',
            },
            {
              name: 'symbol',
              type: 'upload',
              relationTo: 'media',
              required: true,
              label: 'Symbol',
            },
            {
              name: 'purpose',
              type: 'select',
              label: 'Verwendungszweck',
              options: [
                { label: 'Lokale Gruppe', value: 'local-group' },
                { label: 'Event', value: 'event' },
                { label: 'Kampagne', value: 'campaign' },
                { label: 'Partner', value: 'partner' },
              ],
            },
            {
              name: 'usage',
              type: 'textarea',
              label: 'Verwendungshinweise',
            },
          ],
        },
        {
          name: 'placementRules',
          type: 'richText',
          label: 'Platzierungsregeln',
          admin: {
            description: 'Regeln für die Platzierung relativ zum Hauptlogo',
          },
        },
      ],
    },
    {
      name: 'iconLibrary',
      type: 'group',
      label: 'Icon Library Source',
      admin: {
        description: 'Falls ein externes Icon-Set verwendet wird',
      },
      fields: [
        {
          name: 'name',
          type: 'text',
          label: 'Library Name',
          admin: {
            description: 'z.B. "Tabler Icons", "Heroicons", "Lucide"',
          },
        },
        {
          name: 'url',
          type: 'text',
          label: 'Library URL',
        },
        {
          name: 'version',
          type: 'text',
          label: 'Version',
        },
        {
          name: 'license',
          type: 'text',
          label: 'License',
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
