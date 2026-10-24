import type { CollectionConfig, Field } from 'payload'
import { assetScopedRead } from '@/lib/access/brand-access'
import { appendCopyOnDuplicate } from '@/lib/hooks/appendCopyOnDuplicate'
import { parseColumnRatio } from '@/lib/layout/grid-geometry'
import { MEDIA_WITH_BLEED, type GridMedium } from '@/lib/layout/grid-presets'

const HEX_COLOR = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i

const sideFields = (): Field[] => [
  { name: 'top', type: 'number', min: 0, label: 'Top' },
  { name: 'right', type: 'number', min: 0, label: 'Right' },
  { name: 'bottom', type: 'number', min: 0, label: 'Bottom' },
  { name: 'left', type: 'number', min: 0, label: 'Left' },
]

export const LayoutSystems: CollectionConfig = {
  slug: 'layout-systems',
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'createdAt'],
    description: 'Brand grid systems and layout principles for screen, print, social and more',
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
        description: 'z.B. "Raster-System", "Print & Plakat", "Social Media"',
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
      name: 'grids',
      type: 'array',
      label: 'Grids',
      labels: { singular: 'Grid', plural: 'Grids' },
      admin: {
        description:
          'Ein oder mehrere Raster für verschiedene Medien (Bildschirm, Print, Social Media, ...). Alle Maße in der gewählten Einheit.',
        initCollapsed: false,
      },
      fields: [
        {
          type: 'row',
          fields: [
            {
              name: 'name',
              type: 'text',
              required: true,
              label: 'Grid Name',
              admin: {
                description: 'z.B. "Desktop 12-Spalten", "A4 Hochformat", "Instagram Post"',
                width: '50%',
              },
            },
            {
              name: 'medium',
              type: 'select',
              required: true,
              defaultValue: 'screen',
              label: 'Medium',
              options: [
                { label: 'Screen / Web', value: 'screen' },
                { label: 'Print', value: 'print' },
                { label: 'Social Media', value: 'social' },
                { label: 'Presentation', value: 'presentation' },
                { label: 'Signage / Large Format', value: 'signage' },
                { label: 'Packaging', value: 'packaging' },
                { label: 'Other', value: 'other' },
              ],
              admin: { width: '50%' },
            },
          ],
        },
        {
          name: 'formatPresetPicker',
          type: 'ui',
          admin: {
            components: {
              Field: '/components/admin/GridFormatPresetField#GridFormatPresetField',
            },
          },
        },
        {
          type: 'row',
          fields: [
            {
              name: 'width',
              type: 'number',
              required: true,
              min: 1,
              label: 'Width (trim size)',
              admin: { width: '33%' },
            },
            {
              name: 'height',
              type: 'number',
              required: true,
              min: 1,
              label: 'Height (trim size)',
              admin: { width: '33%' },
            },
            {
              name: 'unit',
              type: 'select',
              required: true,
              defaultValue: 'px',
              label: 'Unit',
              options: [
                { label: 'Pixel (px)', value: 'px' },
                { label: 'Millimeter (mm)', value: 'mm' },
                { label: 'Point (pt)', value: 'pt' },
                { label: 'Inch (in)', value: 'in' },
              ],
              admin: { width: '33%' },
            },
          ],
        },
        {
          name: 'preview',
          type: 'ui',
          admin: {
            components: {
              Field: '/components/admin/GridPreviewField#GridPreviewField',
            },
          },
        },
        {
          name: 'columns',
          type: 'group',
          label: 'Columns',
          fields: [
            {
              type: 'row',
              fields: [
                {
                  name: 'count',
                  type: 'number',
                  min: 0,
                  label: 'Number of Columns',
                  admin: { width: '33%' },
                },
                {
                  name: 'gutter',
                  type: 'number',
                  min: 0,
                  label: 'Gutter',
                  admin: { description: 'Abstand zwischen Spalten', width: '33%' },
                },
                {
                  name: 'ratio',
                  type: 'text',
                  label: 'Column Ratio (optional)',
                  admin: {
                    description:
                      'Asymmetrische Spalten, z.B. "2 1 1" bei 3 Spalten. Leer = gleich breit.',
                    width: '33%',
                  },
                  validate: (
                    value: string | null | undefined,
                    { siblingData }: { siblingData: Record<string, unknown> },
                  ) => {
                    if (!value?.trim()) return true
                    const count = Number(siblingData?.count)
                    if (!Number.isFinite(count) || count < 1) {
                      return 'Set the number of columns first.'
                    }
                    return (
                      parseColumnRatio(value, count) !== null ||
                      `Enter exactly ${count} positive numbers, e.g. "${Array.from({ length: count }, (_, i) => (i === 0 ? 2 : 1)).join(' ')}".`
                    )
                  },
                },
              ],
            },
          ],
        },
        {
          name: 'rows',
          type: 'group',
          label: 'Rows',
          admin: { description: 'Optional – für modulare Raster (z.B. Plakate, Social Posts)' },
          fields: [
            {
              type: 'row',
              fields: [
                {
                  name: 'count',
                  type: 'number',
                  min: 0,
                  label: 'Number of Rows',
                  admin: { width: '50%' },
                },
                {
                  name: 'gutter',
                  type: 'number',
                  min: 0,
                  label: 'Row Gutter',
                  admin: { width: '50%' },
                },
              ],
            },
          ],
        },
        {
          name: 'margins',
          type: 'group',
          label: 'Margins',
          admin: { description: 'Abstand zwischen Format-Rand (Beschnitt-Endformat) und Raster' },
          fields: [{ type: 'row', fields: sideFields() }],
        },
        {
          name: 'bleed',
          type: 'group',
          label: 'Bleed',
          admin: {
            description: 'Beschnittzugabe pro Seite (außerhalb des Endformats)',
            condition: (_, siblingData) =>
              MEDIA_WITH_BLEED.includes(siblingData?.medium as GridMedium),
          },
          fields: [{ type: 'row', fields: sideFields() }],
        },
        {
          name: 'safeZone',
          type: 'group',
          label: 'Safe Zone',
          admin: {
            description:
              'Sicherheitsabstand pro Seite, innerhalb dessen wichtige Inhalte bleiben (z.B. UI-Überlagerungen bei Stories)',
          },
          fields: [{ type: 'row', fields: sideFields() }],
        },
        {
          name: 'baseline',
          type: 'group',
          label: 'Baseline Grid',
          fields: [
            {
              type: 'row',
              fields: [
                {
                  name: 'increment',
                  type: 'number',
                  min: 0,
                  label: 'Line Increment',
                  admin: { width: '50%' },
                },
                {
                  name: 'offset',
                  type: 'number',
                  min: 0,
                  label: 'Offset from Top Margin',
                  admin: { width: '50%' },
                },
              ],
            },
          ],
        },
        {
          name: 'maxContentWidth',
          type: 'number',
          min: 0,
          label: 'Max Content Width',
          admin: {
            description:
              'Maximale Inhaltsbreite; bei breiteren Bildschirmen wird der Inhalt zentriert',
            condition: (_, siblingData) => siblingData?.medium === 'screen',
          },
        },
        {
          name: 'breakpoints',
          type: 'array',
          label: 'Breakpoints',
          admin: {
            description: 'Responsive Breakpoints (alle Werte in px)',
            condition: (_, siblingData) => siblingData?.medium === 'screen',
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
              type: 'row',
              fields: [
                { name: 'minWidth', type: 'number', min: 0, label: 'Min Width (px)' },
                { name: 'maxWidth', type: 'number', min: 0, label: 'Max Width (px)' },
              ],
            },
            {
              type: 'row',
              fields: [
                { name: 'columns', type: 'number', min: 0, label: 'Columns' },
                { name: 'gutter', type: 'number', min: 0, label: 'Gutter (px)' },
                { name: 'margin', type: 'number', min: 0, label: 'Margin (px)' },
              ],
            },
          ],
        },
        {
          name: 'zones',
          type: 'array',
          label: 'Zones',
          labels: { singular: 'Zone', plural: 'Zones' },
          admin: {
            description:
              'Benannte Bereiche auf dem Raster, z.B. "Logo-Zone" oder "Headline" (Position in Spalten/Zeilen)',
          },
          fields: [
            {
              type: 'row',
              fields: [
                {
                  name: 'name',
                  type: 'text',
                  required: true,
                  label: 'Zone Name',
                  admin: { width: '50%' },
                },
                {
                  name: 'color',
                  type: 'text',
                  label: 'Color (hex)',
                  admin: { description: 'z.B. #e11d48', width: '50%' },
                  validate: (value: string | null | undefined) =>
                    !value || HEX_COLOR.test(value) || 'Use a hex color like #e11d48.',
                },
              ],
            },
            {
              type: 'row',
              fields: [
                {
                  name: 'colStart',
                  type: 'number',
                  min: 1,
                  defaultValue: 1,
                  label: 'Start Column',
                },
                {
                  name: 'colSpan',
                  type: 'number',
                  min: 1,
                  defaultValue: 1,
                  label: 'Column Span',
                },
                {
                  name: 'rowStart',
                  type: 'number',
                  min: 1,
                  label: 'Start Row',
                  admin: { description: 'Leer = volle Höhe' },
                },
                {
                  name: 'rowSpan',
                  type: 'number',
                  min: 1,
                  label: 'Row Span',
                },
              ],
            },
            {
              name: 'note',
              type: 'textarea',
              label: 'Usage Note',
            },
          ],
        },
        {
          name: 'notes',
          type: 'textarea',
          label: 'Notes',
          admin: { description: 'Hinweise zu diesem Raster, z.B. Druckdaten-Anforderungen' },
        },
      ],
    },
    {
      name: 'spacingScale',
      type: 'array',
      label: 'Spacing Scale',
      admin: {
        description: 'Konsistente Abstände für das Design (Bildschirm, Print, Verpackung, ...)',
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
          type: 'row',
          fields: [
            {
              name: 'value',
              type: 'number',
              required: true,
              label: 'Value',
              admin: { width: '50%' },
            },
            {
              name: 'unit',
              type: 'select',
              required: true,
              defaultValue: 'px',
              label: 'Unit',
              options: [
                { label: 'px', value: 'px' },
                { label: 'mm', value: 'mm' },
                { label: 'pt', value: 'pt' },
                { label: 'rem', value: 'rem' },
              ],
              admin: { width: '50%' },
            },
          ],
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
            { label: 'Print - Other', value: 'print-other' },
            { label: 'Signage / Large Format', value: 'signage' },
            { label: 'Packaging', value: 'packaging' },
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
