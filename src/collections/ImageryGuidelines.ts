import type { CollectionConfig } from 'payload'
import { assetScopedRead } from '@/lib/access/brand-access'
import { appendCopyOnDuplicate } from '@/lib/hooks/appendCopyOnDuplicate'

export const ImageryGuidelines: CollectionConfig = {
  slug: 'imagery-guidelines',
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'createdAt'],
    description: 'Brand photography and illustration guidelines',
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
      label: 'Guidelines Name',
      hooks: { beforeDuplicate: [appendCopyOnDuplicate] },
      admin: {
        description: 'z.B. "Bildsprache", "Photography Guidelines"',
      },
    },
    {
      name: 'overview',
      type: 'richText',
      label: 'Overview',
      admin: {
        description: 'Allgemeine Einführung in die Bildsprache der Marke',
      },
    },
    // ==========================================
    // PHOTOGRAPHY DIRECTION
    // ==========================================
    {
      name: 'photographyDirection',
      type: 'group',
      label: 'Photography Direction',
      admin: {
        description: 'Spezifische Richtlinien für Fotografie',
      },
      fields: [
        {
          name: 'style',
          type: 'richText',
          label: 'Photography Style',
          admin: {
            description: 'Allgemeiner Stil (z.B. authentisch, inszeniert, dokumentarisch)',
          },
        },
        {
          name: 'lighting',
          type: 'richText',
          label: 'Lighting Guidelines',
          admin: {
            description: 'Beleuchtungsrichtlinien (z.B. natürliches Licht, weiche Schatten)',
          },
        },
        {
          name: 'colorGrading',
          type: 'richText',
          label: 'Color Grading',
          admin: {
            description: 'Farbbearbeitung und Filter-Richtlinien',
          },
        },
        {
          name: 'composition',
          type: 'richText',
          label: 'Composition Guidelines',
          admin: {
            description: 'Bildkomposition, Blickwinkel, Schnitt',
          },
        },
        {
          name: 'subjectGuidelines',
          type: 'richText',
          label: 'Subject Matter Guidelines',
          admin: {
            description: 'Geeignete Motive und Themen',
          },
        },
      ],
    },
    // ==========================================
    // DIVERSITY & INCLUSION
    // ==========================================
    {
      name: 'diversityGuidelines',
      type: 'group',
      label: 'Diversity & Inclusion',
      admin: {
        description: 'Richtlinien für inklusive Bildsprache',
      },
      fields: [
        {
          name: 'principles',
          type: 'array',
          label: 'Diversity Principles',
          fields: [
            {
              name: 'title',
              type: 'text',
              required: true,
              label: 'Principle',
            },
            {
              name: 'description',
              type: 'textarea',
              label: 'Description',
            },
          ],
        },
        {
          name: 'guidelines',
          type: 'richText',
          label: 'Inclusive Imagery Guidelines',
          admin: {
            description: 'Detaillierte Richtlinien für diverse Repräsentation',
          },
        },
        {
          name: 'avoidList',
          type: 'array',
          label: 'What to Avoid',
          admin: {
            description: 'Stereotypen und problematische Darstellungen',
          },
          fields: [
            {
              name: 'item',
              type: 'text',
              required: true,
              label: 'Avoid',
            },
            {
              name: 'reason',
              type: 'textarea',
              label: 'Reason',
            },
          ],
        },
      ],
    },
    // ==========================================
    // ILLUSTRATION STYLE
    // ==========================================
    {
      name: 'illustrationStyle',
      type: 'group',
      label: 'Illustration Style',
      admin: {
        description: 'Richtlinien für Illustrationen (falls verwendet)',
      },
      fields: [
        {
          name: 'style',
          type: 'richText',
          label: 'Illustration Style',
          admin: {
            description: 'Art und Stil der Illustrationen',
          },
        },
        {
          name: 'colorUsage',
          type: 'richText',
          label: 'Color Usage in Illustrations',
        },
        {
          name: 'lineWeight',
          type: 'text',
          label: 'Line Weight',
          admin: {
            description: 'Standard-Linienstärke für Illustrationen',
          },
        },
        {
          name: 'examples',
          type: 'array',
          label: 'Illustration Examples',
          fields: [
            {
              name: 'image',
              type: 'upload',
              relationTo: 'media',
              required: true,
            },
            {
              name: 'caption',
              type: 'text',
              label: 'Caption',
            },
          ],
        },
      ],
    },
    // ==========================================
    // DATA VISUALIZATION
    // ==========================================
    {
      name: 'dataVisualization',
      type: 'group',
      label: 'Data Visualization',
      admin: {
        description: 'Richtlinien für Diagramme und Datenvisualisierung',
      },
      fields: [
        {
          name: 'chartStyles',
          type: 'richText',
          label: 'Chart Style Guidelines',
          admin: {
            description: 'Stil für Balken-, Linien-, Kreisdiagramme etc.',
          },
        },
        {
          name: 'colorUsage',
          type: 'richText',
          label: 'Color Usage in Charts',
          admin: {
            description: 'Welche Farben für Datenvisualisierung verwenden',
          },
        },
        {
          name: 'accessibilityNotes',
          type: 'richText',
          label: 'Accessibility Notes',
          admin: {
            description: 'Barrierefreiheit bei Datenvisualisierung',
          },
        },
        {
          name: 'examples',
          type: 'array',
          label: 'Chart Examples',
          fields: [
            {
              name: 'image',
              type: 'upload',
              relationTo: 'media',
              required: true,
            },
            {
              name: 'chartType',
              type: 'select',
              label: 'Chart Type',
              options: [
                { label: 'Bar Chart', value: 'bar' },
                { label: 'Line Chart', value: 'line' },
                { label: 'Pie Chart', value: 'pie' },
                { label: 'Donut Chart', value: 'donut' },
                { label: 'Area Chart', value: 'area' },
                { label: 'Scatter Plot', value: 'scatter' },
                { label: 'Table', value: 'table' },
                { label: 'Infographic', value: 'infographic' },
              ],
            },
            {
              name: 'caption',
              type: 'text',
              label: 'Caption',
            },
          ],
        },
      ],
    },
    // ==========================================
    // PATTERNS & TEXTURES
    // ==========================================
    {
      name: 'patternsTextures',
      type: 'group',
      label: 'Patterns & Textures',
      admin: {
        description: 'Muster und Texturen der Marke',
      },
      fields: [
        {
          name: 'guidelines',
          type: 'richText',
          label: 'Usage Guidelines',
          admin: {
            description: 'Wann und wie Muster/Texturen einsetzen',
          },
        },
        {
          name: 'library',
          type: 'array',
          label: 'Pattern Library',
          fields: [
            {
              name: 'name',
              type: 'text',
              required: true,
              label: 'Pattern Name',
            },
            {
              name: 'file',
              type: 'upload',
              relationTo: 'media',
              required: true,
              label: 'Pattern File',
            },
            {
              name: 'usage',
              type: 'textarea',
              label: 'Usage Notes',
            },
          ],
        },
      ],
    },
    // ==========================================
    // EXAMPLES
    // ==========================================
    {
      name: 'goodExamples',
      type: 'array',
      label: 'Good Examples',
      admin: {
        description: 'Beispiele für korrekte Bildsprache',
      },
      fields: [
        {
          name: 'image',
          type: 'upload',
          relationTo: 'media',
          required: true,
        },
        {
          name: 'caption',
          type: 'text',
          label: 'Caption',
        },
        {
          name: 'whyGood',
          type: 'textarea',
          label: 'Why This Works',
        },
      ],
    },
    {
      name: 'badExamples',
      type: 'array',
      label: 'What to Avoid',
      admin: {
        description: 'Beispiele für zu vermeidende Bildsprache',
      },
      fields: [
        {
          name: 'image',
          type: 'upload',
          relationTo: 'media',
          required: true,
        },
        {
          name: 'caption',
          type: 'text',
          label: 'Caption',
        },
        {
          name: 'whyBad',
          type: 'textarea',
          label: 'Why to Avoid',
        },
      ],
    },
    // ==========================================
    // PRACTICAL TIPS
    // ==========================================
    {
      name: 'practicalTips',
      type: 'richText',
      label: 'Practical Tips',
      admin: {
        description: 'Praktische Tipps für die Bildauswahl und -erstellung',
      },
    },
    {
      name: 'imageSearchKeywords',
      type: 'array',
      label: 'Recommended Search Keywords',
      admin: {
        description: 'Empfohlene Suchbegriffe für Bilddatenbanken',
      },
      fields: [
        {
          name: 'keyword',
          type: 'text',
          required: true,
          label: 'Keyword',
        },
        {
          name: 'notes',
          type: 'text',
          label: 'Notes',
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
