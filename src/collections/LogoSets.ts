import type { CollectionConfig } from 'payload'
import { appendCopyOnDuplicate } from '@/lib/hooks/appendCopyOnDuplicate'
import { assetScopedRead } from '@/lib/access/brand-access'

export const LogoSets: CollectionConfig = {
  slug: 'logo-sets',
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'variant', 'format'],
    description: 'Brand logo variations and usage',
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
      label: { en: 'Logo Name', de: 'Logo-Name' },
      admin: {
        description: {
          en: 'e.g., "Primary Logo", "Monochrome Logo", "Icon Only"',
          de: 'z.B. „Primärlogo“, „Monochrom-Logo“, „Nur Icon“',
        },
      },
    },
    {
      name: 'variant',
      type: 'select',
      required: true,
      label: { en: 'Variant', de: 'Variante' },
      options: [
        { label: { en: 'Primary', de: 'Primär' }, value: 'primary' },
        { label: { en: 'Secondary', de: 'Sekundär' }, value: 'secondary' },
        { label: { en: 'Icon/Mark', de: 'Icon/Markenzeichen' }, value: 'icon' },
        { label: { en: 'Wordmark', de: 'Wortmarke' }, value: 'wordmark' },
        { label: { en: 'Horizontal', de: 'Horizontal' }, value: 'horizontal' },
        { label: { en: 'Vertical/Stacked', de: 'Vertikal/Gestapelt' }, value: 'vertical' },
        { label: { en: 'Monochrome', de: 'Monochrom' }, value: 'monochrome' },
        { label: { en: 'Reversed', de: 'Invertiert' }, value: 'reversed' },
      ],
    },
    {
      name: 'format',
      type: 'select',
      required: true,
      label: { en: 'Format', de: 'Format' },
      options: [
        { label: { en: 'Full Color', de: 'Vollfarbe' }, value: 'full-color' },
        { label: { en: 'Black', de: 'Schwarz' }, value: 'black' },
        { label: { en: 'White', de: 'Weiß' }, value: 'white' },
        { label: { en: 'Single Color', de: 'Einfarbig' }, value: 'single-color' },
      ],
    },
    {
      name: 'files',
      type: 'group',
      label: { en: 'Logo Files', de: 'Logo-Dateien' },
      fields: [
        {
          name: 'svg',
          type: 'upload',
          relationTo: 'media',
          label: { en: 'SVG (Vector)', de: 'SVG (Vektor)' },
          admin: {
            description: {
              en: 'Preferred format for web and scaling',
              de: 'Bevorzugtes Format für Web und Skalierung',
            },
          },
        },
        {
          name: 'png',
          type: 'upload',
          relationTo: 'media',
          label: { en: 'PNG (Transparent)', de: 'PNG (Transparent)' },
        },
        {
          name: 'jpg',
          type: 'upload',
          relationTo: 'media',
          label: { en: 'JPG (With Background)', de: 'JPG (Mit Hintergrund)' },
        },
        {
          name: 'eps',
          type: 'upload',
          relationTo: 'media',
          label: { en: 'EPS (Print)', de: 'EPS (Druck)' },
          admin: {
            description: { en: 'For print production use', de: 'Für den Druckproduktionseinsatz' },
          },
        },
        {
          name: 'pdf',
          type: 'upload',
          relationTo: 'media',
          label: { en: 'PDF (Print)', de: 'PDF (Druck)' },
        },
      ],
    },
    {
      name: 'construction',
      type: 'group',
      label: { en: 'Logo Construction', de: 'Logo-Konstruktion' },
      admin: {
        description: {
          en: 'Technical specifications for logo construction',
          de: 'Technische Spezifikationen für die Logo-Konstruktion',
        },
      },
      fields: [
        {
          name: 'constructionImage',
          type: 'upload',
          relationTo: 'media',
          label: { en: 'Construction Grid Image', de: 'Konstruktionsraster' },
          admin: {
            description: {
              en: 'Image showing logo grid, proportions, and construction',
              de: 'Bild mit Logo-Raster, Proportionen und Konstruktion',
            },
          },
        },
        {
          name: 'clearSpaceRatio',
          type: 'number',
          label: { en: 'Clear Space Ratio', de: 'Freiraume-Verhältnis' },
          admin: {
            description: {
              en: 'Multiplier of logo height for minimum clear space (e.g., 0.5 = half logo height)',
              de: 'Faktor der Logo-Höhe für den Mindestfreiraum (z.B. 0,5 = halbe Logo-Höhe)',
            },
            step: 0.1,
          },
        },
        {
          name: 'clearSpaceImage',
          type: 'upload',
          relationTo: 'media',
          label: { en: 'Clear Space Diagram', de: 'Freiraume-Diagramm' },
          admin: {
            description: {
              en: 'Visual showing clear space requirements',
              de: 'Darstellung der Freiraum-Anforderungen',
            },
          },
        },
      ],
    },
    {
      name: 'dimensions',
      type: 'group',
      label: { en: 'Dimensions & Specifications', de: 'Abmessungen & Spezifikationen' },
      fields: [
        {
          name: 'minimumSize',
          type: 'group',
          label: { en: 'Minimum Size', de: 'Minimale Größe' },
          fields: [
            {
              name: 'width',
              type: 'number',
              label: { en: 'Minimum Width', de: 'Minimale Breite' },
              admin: {
                description: {
                  en: 'Smallest width the logo should be displayed',
                  de: 'Kleinste Breite, in der das Logo angezeigt werden soll',
                },
              },
            },
            {
              name: 'height',
              type: 'number',
              label: { en: 'Minimum Height', de: 'Minimale Höhe' },
              admin: {
                description: {
                  en: 'Smallest height the logo should be displayed',
                  de: 'Kleinste Höhe, in der das Logo angezeigt werden soll',
                },
              },
            },
            {
              name: 'unit',
              type: 'select',
              label: { en: 'Unit', de: 'Einheit' },
              defaultValue: 'px',
              options: [
                { label: { en: 'Pixels (px)', de: 'Pixel (px)' }, value: 'px' },
                { label: { en: 'Millimeters (mm)', de: 'Millimeter (mm)' }, value: 'mm' },
                { label: { en: 'Inches (in)', de: 'Zoll (in)' }, value: 'in' },
              ],
            },
          ],
        },
        {
          name: 'clearSpace',
          type: 'text',
          label: { en: 'Clear Space (Legacy)', de: 'Freiraume (Legacy)' },
          admin: {
            description: {
              en: 'Text description of minimum space around logo',
              de: 'Textbeschreibung des Mindestabstands um das Logo',
            },
          },
        },
        {
          name: 'aspectRatio',
          type: 'text',
          label: { en: 'Aspect Ratio', de: 'Seitenverhältnis' },
          admin: {
            description: { en: 'e.g., "16:9", "1:1", "4:3"', de: 'z.B. „16:9“, „1:1“, „4:3“' },
          },
        },
      ],
    },
    {
      name: 'responsiveVersions',
      type: 'array',
      label: { en: 'Responsive Versions', de: 'Responsive Varianten' },
      admin: {
        description: {
          en: 'Size-specific logo variants for different contexts',
          de: 'Größenspezifische Logo-Varianten für verschiedene Kontexte',
        },
      },
      fields: [
        {
          name: 'name',
          type: 'text',
          required: true,
          label: { en: 'Version Name', de: 'Variantenname' },
          admin: {
            description: {
              en: 'e.g., "Mobile", "Favicon", "Large Print"',
              de: 'z.B. „Mobil“, „Favicon“, „Großdruck“',
            },
          },
        },
        {
          name: 'file',
          type: 'upload',
          relationTo: 'media',
          required: true,
          label: { en: 'Logo File', de: 'Logo-Datei' },
        },
        {
          name: 'minWidth',
          type: 'number',
          label: { en: 'Min Viewport/Size (px)', de: 'Min. Ansichtsfenster/Größe (px)' },
        },
        {
          name: 'maxWidth',
          type: 'number',
          label: { en: 'Max Viewport/Size (px)', de: 'Max. Ansichtsfenster/Größe (px)' },
        },
        {
          name: 'context',
          type: 'select',
          label: { en: 'Use Context', de: 'Verwendungskontext' },
          options: [
            { label: { en: 'Web - Desktop', de: 'Web – Desktop' }, value: 'web-desktop' },
            { label: { en: 'Web - Mobile', de: 'Web – Mobil' }, value: 'web-mobile' },
            { label: { en: 'App Icon', de: 'App-Icon' }, value: 'app-icon' },
            { label: { en: 'Social Media', de: 'Social Media' }, value: 'social' },
            { label: { en: 'Print - Small', de: 'Druck – Klein' }, value: 'print-small' },
            { label: { en: 'Print - Large', de: 'Druck – Groß' }, value: 'print-large' },
            { label: { en: 'Signage', de: 'Beschilderung' }, value: 'signage' },
          ],
        },
      ],
    },
    {
      name: 'usage',
      type: 'group',
      label: { en: 'Usage Guidelines', de: 'Verwendungsrichtlinien' },
      fields: [
        {
          name: 'description',
          type: 'richText',
          label: { en: 'When to Use', de: 'Wann verwenden' },
        },
        {
          name: 'dos',
          type: 'array',
          label: { en: 'Dos', de: "Do's" },
          admin: {
            description: {
              en: 'Correct ways to use this logo',
              de: 'Richtige Verwendung dieses Logos',
            },
          },
          fields: [
            {
              name: 'rule',
              type: 'text',
              required: true,
              label: { en: 'Rule', de: 'Regel' },
              admin: {
                description: {
                  en: 'e.g., "Use on plain, uncluttered backgrounds"',
                  de: 'z.B. „Auf schlichten, aufgeräumten Hintergründen verwenden“',
                },
              },
            },
            {
              name: 'example',
              type: 'upload',
              relationTo: 'media',
              label: { en: 'Good Example Image', de: 'Positives Beispielbild' },
            },
          ],
        },
        {
          name: 'donts',
          type: 'array',
          label: { en: "Don'ts", de: "Don'ts" },
          admin: {
            description: {
              en: 'What NOT to do with this logo',
              de: 'Was man mit diesem Logo NICHT tun soll',
            },
          },
          fields: [
            {
              name: 'rule',
              type: 'text',
              required: true,
              label: { en: 'Rule', de: 'Regel' },
              admin: {
                description: {
                  en: 'e.g., "Do not stretch or distort"',
                  de: 'z.B. „Nicht strecken oder verzerren“',
                },
              },
            },
            {
              name: 'example',
              type: 'upload',
              relationTo: 'media',
              label: { en: 'Bad Example Image', de: 'Negatives Beispielbild' },
            },
          ],
        },
        {
          name: 'backgroundColors',
          type: 'array',
          label: { en: 'Approved Background Colors', de: 'Genehmigte Hintergrundfarben' },
          fields: [
            {
              name: 'color',
              type: 'text',
              required: true,
              label: { en: 'Color (hex)', de: 'Farbe (hex)' },
            },
            {
              name: 'name',
              type: 'text',
              label: { en: 'Color Name', de: 'Farbname' },
            },
          ],
        },
      ],
    },
    {
      name: 'cobrandingGuidelines',
      type: 'richText',
      label: { en: 'Co-Branding Guidelines', de: 'Co-Branding-Richtlinien' },
      admin: {
        description: {
          en: 'Rules for placing this logo alongside partner logos',
          de: 'Regeln für die Platzierung dieses Logos neben Partnerlogos',
        },
      },
    },
    {
      name: 'subdivisionVariants',
      type: 'array',
      label: { en: 'Subdivision Variants', de: 'Unternehmens-Varianten' },
      admin: {
        description: {
          en: 'Logo variants for different countries, regions, or divisions — same base logo with different subtext or localization',
          de: 'Logo-Varianten für verschiedene Länder, Regionen oder Abteilungen – gleiches Basislogo mit unterschiedlichem Zusatztext oder Lokalisierung',
        },
      },
      fields: [
        {
          name: 'name',
          type: 'text',
          required: true,
          label: { en: 'Variant Name', de: 'Variantenname' },
          admin: {
            description: {
              en: 'e.g., "Germany", "Asia Pacific", "Pro Division"',
              de: 'z.B. „Deutschland“, „Asien-Pazifik“, „Pro-Division“',
            },
          },
        },
        {
          name: 'description',
          type: 'textarea',
          label: { en: 'Description', de: 'Beschreibung' },
          admin: {
            description: {
              en: 'When and where to use this variant',
              de: 'Wann und wo diese Variante verwendet werden soll',
            },
          },
        },
        {
          name: 'files',
          type: 'group',
          label: { en: 'Logo Files', de: 'Logo-Dateien' },
          fields: [
            {
              name: 'svg',
              type: 'upload',
              relationTo: 'media',
              label: { en: 'SVG (Vector)', de: 'SVG (Vektor)' },
              admin: {
                description: {
                  en: 'Preferred format for web and scaling',
                  de: 'Bevorzugtes Format für Web und Skalierung',
                },
              },
            },
            {
              name: 'png',
              type: 'upload',
              relationTo: 'media',
              label: { en: 'PNG (Transparent)', de: 'PNG (Transparent)' },
            },
            {
              name: 'jpg',
              type: 'upload',
              relationTo: 'media',
              label: { en: 'JPG (With Background)', de: 'JPG (Mit Hintergrund)' },
            },
            {
              name: 'eps',
              type: 'upload',
              relationTo: 'media',
              label: { en: 'EPS (Print)', de: 'EPS (Druck)' },
            },
            {
              name: 'pdf',
              type: 'upload',
              relationTo: 'media',
              label: { en: 'PDF (Print)', de: 'PDF (Druck)' },
            },
          ],
        },
      ],
    },
    {
      name: 'brand',
      type: 'relationship',
      relationTo: 'brands',
      label: { en: 'Brand', de: 'Marke' },
    },
    {
      name: 'isPrivate',
      type: 'checkbox',
      label: {
        en: 'Private (hide from external/anonymous users)',
        de: 'Privat (für externe/anonyme Nutzer verbergen)',
      },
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
