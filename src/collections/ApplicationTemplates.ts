import type { CollectionConfig } from 'payload'

export const ApplicationTemplates: CollectionConfig = {
  slug: 'application-templates',
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'type', 'createdAt'],
    description: 'Brand application templates (stationery, digital, etc.)',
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
      label: 'Template Name',
      admin: {
        description: 'z.B. "Visitenkarte", "Briefbogen", "PowerPoint Vorlage"',
      },
    },
    {
      name: 'type',
      type: 'select',
      required: true,
      label: 'Template Type',
      options: [
        { label: 'Visitenkarte', value: 'business-card' },
        { label: 'Briefbogen', value: 'letterhead' },
        { label: 'Briefumschlag', value: 'envelope' },
        { label: 'E-Mail-Signatur', value: 'email-signature' },
        { label: 'Präsentation', value: 'presentation' },
        { label: 'Social Media', value: 'social-media' },
        { label: 'Dokument', value: 'document' },
        { label: 'Poster / Plakat', value: 'poster' },
        { label: 'Flyer', value: 'flyer' },
        { label: 'Banner', value: 'banner' },
        { label: 'Namensschilder', value: 'name-badge' },
        { label: 'Sonstiges', value: 'other' },
      ],
    },
    {
      name: 'description',
      type: 'richText',
      label: 'Description',
      admin: {
        description: 'Beschreibung und Anwendungshinweise',
      },
    },
    {
      name: 'previewImage',
      type: 'upload',
      relationTo: 'media',
      label: 'Preview Image',
      admin: {
        description: 'Vorschaubild der Vorlage',
      },
    },
    {
      name: 'templateFiles',
      type: 'array',
      label: 'Template Files',
      admin: {
        description: 'Herunterladbare Vorlagendateien',
      },
      fields: [
        {
          name: 'file',
          type: 'upload',
          relationTo: 'media',
          required: true,
          label: 'File',
        },
        {
          name: 'format',
          type: 'select',
          required: true,
          label: 'Format',
          options: [
            { label: 'Adobe InDesign (.indd)', value: 'indesign' },
            { label: 'Adobe Illustrator (.ai)', value: 'illustrator' },
            { label: 'Adobe Photoshop (.psd)', value: 'photoshop' },
            { label: 'PDF', value: 'pdf' },
            { label: 'Microsoft Word (.docx)', value: 'word' },
            { label: 'Microsoft PowerPoint (.pptx)', value: 'powerpoint' },
            { label: 'Google Docs', value: 'google-docs' },
            { label: 'Google Slides', value: 'google-slides' },
            { label: 'Figma', value: 'figma' },
            { label: 'Canva', value: 'canva' },
            { label: 'HTML', value: 'html' },
            { label: 'PNG', value: 'png' },
            { label: 'SVG', value: 'svg' },
          ],
        },
        {
          name: 'description',
          type: 'text',
          label: 'File Description',
          admin: {
            description: 'z.B. "Editierbare Version", "Druckfertig"',
          },
        },
      ],
    },
    {
      name: 'specifications',
      type: 'group',
      label: 'Specifications',
      fields: [
        {
          name: 'dimensions',
          type: 'group',
          label: 'Dimensions',
          fields: [
            {
              name: 'width',
              type: 'number',
              label: 'Width',
            },
            {
              name: 'height',
              type: 'number',
              label: 'Height',
            },
            {
              name: 'unit',
              type: 'select',
              label: 'Unit',
              defaultValue: 'mm',
              options: [
                { label: 'Millimeter (mm)', value: 'mm' },
                { label: 'Zentimeter (cm)', value: 'cm' },
                { label: 'Pixel (px)', value: 'px' },
                { label: 'Zoll (in)', value: 'in' },
              ],
            },
          ],
        },
        {
          name: 'bleed',
          type: 'text',
          label: 'Bleed (Print)',
          admin: {
            description: 'Beschnittzugabe (z.B. "3mm")',
          },
        },
        {
          name: 'safeZone',
          type: 'text',
          label: 'Safe Zone',
          admin: {
            description: 'Sicherheitsbereich für wichtige Inhalte',
          },
        },
        {
          name: 'colorMode',
          type: 'select',
          label: 'Color Mode',
          options: [
            { label: 'CMYK (Print)', value: 'cmyk' },
            { label: 'RGB (Digital)', value: 'rgb' },
            { label: 'Both', value: 'both' },
          ],
        },
        {
          name: 'resolution',
          type: 'text',
          label: 'Resolution',
          admin: {
            description: 'z.B. "300 DPI" für Print, "72 DPI" für Web',
          },
        },
      ],
    },
    {
      name: 'editableElements',
      type: 'array',
      label: 'Editable Elements',
      admin: {
        description: 'Welche Elemente bearbeitet werden dürfen',
      },
      fields: [
        {
          name: 'element',
          type: 'text',
          required: true,
          label: 'Element',
          admin: {
            description: 'z.B. "Name", "Titel", "E-Mail", "Telefon"',
          },
        },
        {
          name: 'notes',
          type: 'text',
          label: 'Notes',
          admin: {
            description: 'Hinweise zur Bearbeitung',
          },
        },
      ],
    },
    {
      name: 'lockedElements',
      type: 'array',
      label: 'Locked Elements',
      admin: {
        description: 'Elemente, die NICHT verändert werden dürfen',
      },
      fields: [
        {
          name: 'element',
          type: 'text',
          required: true,
          label: 'Element',
          admin: {
            description: 'z.B. "Logo", "Markenfarben", "Schriftart"',
          },
        },
        {
          name: 'reason',
          type: 'text',
          label: 'Reason',
        },
      ],
    },
    {
      name: 'usageGuidelines',
      type: 'richText',
      label: 'Usage Guidelines',
      admin: {
        description: 'Detaillierte Anleitung zur Verwendung der Vorlage',
      },
    },
    {
      name: 'socialMediaSpecs',
      type: 'group',
      label: 'Social Media Specifications',
      admin: {
        condition: (data) => data?.type === 'social-media',
        description: 'Spezifische Angaben für Social-Media-Vorlagen',
      },
      fields: [
        {
          name: 'platform',
          type: 'select',
          label: 'Platform',
          hasMany: true,
          options: [
            { label: 'Instagram Post', value: 'instagram-post' },
            { label: 'Instagram Story', value: 'instagram-story' },
            { label: 'Instagram Reel Cover', value: 'instagram-reel' },
            { label: 'Facebook Post', value: 'facebook-post' },
            { label: 'Facebook Cover', value: 'facebook-cover' },
            { label: 'LinkedIn Post', value: 'linkedin-post' },
            { label: 'LinkedIn Banner', value: 'linkedin-banner' },
            { label: 'Twitter/X Post', value: 'twitter-post' },
            { label: 'Twitter/X Header', value: 'twitter-header' },
            { label: 'YouTube Thumbnail', value: 'youtube-thumbnail' },
            { label: 'TikTok', value: 'tiktok' },
          ],
        },
        {
          name: 'aspectRatio',
          type: 'text',
          label: 'Aspect Ratio',
          admin: {
            description: 'z.B. "1:1", "9:16", "16:9"',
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
