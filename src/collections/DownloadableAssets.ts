import type { CollectionConfig } from 'payload'
import { appendCopyOnDuplicate } from '@/lib/hooks/appendCopyOnDuplicate'
import { assetScopedRead } from '@/lib/access/brand-access'

export const DownloadableAssets: CollectionConfig = {
  slug: 'downloadable-assets',
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'type', 'brand', 'license.usageScope', 'updatedAt'],
    description: 'Downloadable brand templates and collateral files',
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
    // ===== BASIC INFO =====
    {
      name: 'name',
      type: 'text',
      required: true,
      hooks: { beforeDuplicate: [appendCopyOnDuplicate] },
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
      name: 'outputType',
      type: 'select',
      label: 'Output Type',
      hasMany: true,
      options: [
        { label: 'Print (Professional)', value: 'print-professional' },
        { label: 'Print (Office)', value: 'print-office' },
        { label: 'Digital / Screen', value: 'digital-screen' },
        { label: 'Web', value: 'web' },
        { label: 'Video', value: 'video' },
      ],
      admin: {
        description: 'Intended output/usage context',
      },
    },

    // ===== TEMPLATE FILES =====
    {
      name: 'templateFiles',
      type: 'array',
      label: 'Template Files',
      dbName: 'dl_files',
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
            { label: 'Microsoft Excel (.xlsx)', value: 'excel' },
            { label: 'Google Docs', value: 'google-docs' },
            { label: 'Google Slides', value: 'google-slides' },
            { label: 'Figma', value: 'figma' },
            { label: 'Canva', value: 'canva' },
            { label: 'Sketch', value: 'sketch' },
            { label: 'HTML', value: 'html' },
            { label: 'PNG', value: 'png' },
            { label: 'SVG', value: 'svg' },
            { label: 'ZIP Archive', value: 'zip' },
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
        // File-level metadata group
        {
          name: 'fileMetadata',
          type: 'group',
          label: 'File Metadata',
          admin: {
            description: 'Technical details for this specific file',
          },
          fields: [
            {
              name: 'softwareVersion',
              type: 'text',
              label: 'Software Version',
              admin: {
                description: 'Minimum version required (e.g., "InDesign CC 2023+", "Word 2019+")',
              },
            },
            {
              name: 'fontsUsed',
              type: 'array',
              label: 'Fonts Used',
              dbName: 'dl_fonts',
              admin: {
                description: 'List fonts required to edit this file',
              },
              fields: [
                {
                  name: 'fontName',
                  type: 'text',
                  required: true,
                  label: 'Font Name',
                },
                {
                  name: 'fontSource',
                  type: 'select',
                  label: 'Source',
                  dbName: 'font_src',
                  options: [
                    { label: 'Embedded in file', value: 'embedded' },
                    { label: 'Google Fonts', value: 'google' },
                    { label: 'Adobe Fonts', value: 'adobe' },
                    { label: 'System Font', value: 'system' },
                    { label: 'Custom (purchase required)', value: 'custom' },
                  ],
                },
                {
                  name: 'downloadUrl',
                  type: 'text',
                  label: 'Download/Purchase URL',
                  admin: {
                    condition: (data, siblingData) =>
                      ['google', 'adobe', 'custom'].includes(siblingData?.fontSource || ''),
                  },
                },
              ],
            },
            {
              name: 'linkedAssets',
              type: 'select',
              label: 'Linked Assets',
              dbName: 'linked_ast',
              admin: {
                description: 'Are images/assets embedded or linked?',
              },
              options: [
                { label: 'All embedded (ready to use)', value: 'embedded' },
                { label: 'Linked (files included in package)', value: 'linked-included' },
                { label: 'Linked (download separately)', value: 'linked-separate' },
              ],
            },
          ],
        },
      ],
    },

    // ===== SPECIFICATIONS =====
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

    // ===== SOCIAL MEDIA SPECS (conditional) =====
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

    // ===== USAGE GUIDELINES =====
    {
      name: 'usageGuidelines',
      type: 'richText',
      label: 'Usage Guidelines',
      admin: {
        description: 'Detaillierte Anleitung zur Verwendung der Vorlage',
      },
    },

    // ===== VERSIONING =====
    {
      name: 'versioning',
      type: 'group',
      label: 'Versioning',
      fields: [
        {
          name: 'version',
          type: 'text',
          label: 'Version',
          admin: {
            description: 'e.g., "1.0", "2.3", "2024-Q4"',
          },
        },
        {
          name: 'lastUpdated',
          type: 'date',
          label: 'Last Updated',
          admin: {
            description: 'When was this template last revised?',
            date: {
              pickerAppearance: 'dayOnly',
            },
          },
        },
        {
          name: 'changelog',
          type: 'textarea',
          label: 'Changelog',
          admin: {
            description: 'What changed in this version?',
          },
        },
        {
          name: 'relatedAssets',
          type: 'relationship',
          relationTo: 'downloadable-assets',
          hasMany: true,
          label: 'Related Assets',
          admin: {
            description: 'Other templates in this set (e.g., business card + letterhead)',
          },
        },
      ],
    },

    // ===== LICENSE & RIGHTS =====
    {
      name: 'license',
      type: 'group',
      label: 'License & Rights',
      fields: [
        {
          name: 'usageScope',
          type: 'select',
          label: 'Usage Scope',
          defaultValue: 'internal-only',
          options: [
            { label: 'Internal Only (Employees)', value: 'internal-only' },
            { label: 'Partners (Agencies, Vendors)', value: 'partners' },
            { label: 'Public (Marketing Use)', value: 'public' },
            { label: 'Restricted (Specific Approval)', value: 'restricted' },
          ],
          admin: {
            description: 'Who can use this asset?',
          },
        },
        {
          name: 'approvalRequired',
          type: 'checkbox',
          label: 'Approval Required',
          defaultValue: false,
          admin: {
            description: 'Requires sign-off before use',
          },
        },
        {
          name: 'approver',
          type: 'relationship',
          relationTo: 'users',
          label: 'Approver',
          admin: {
            condition: (data, siblingData) => siblingData?.approvalRequired === true,
            description: 'Who needs to approve usage?',
          },
        },
        {
          name: 'expirationDate',
          type: 'date',
          label: 'Expiration Date',
          admin: {
            description: 'Asset expires/needs review after this date',
            date: {
              pickerAppearance: 'dayOnly',
            },
          },
        },
        {
          name: 'territories',
          type: 'select',
          label: 'Territories',
          hasMany: true,
          options: [
            { label: 'Global', value: 'global' },
            { label: 'DACH (Germany, Austria, Switzerland)', value: 'dach' },
            { label: 'European Union', value: 'eu' },
            { label: 'North America', value: 'na' },
            { label: 'Asia Pacific', value: 'apac' },
            { label: 'Latin America', value: 'latam' },
          ],
          admin: {
            description: 'Where can this asset be used?',
          },
        },
        {
          name: 'restrictions',
          type: 'textarea',
          label: 'Restrictions',
          admin: {
            description: 'Any specific limitations on use',
          },
        },
        {
          name: 'legalNotes',
          type: 'textarea',
          label: 'Legal Notes',
          admin: {
            description: 'Copyright notices, attribution requirements',
          },
        },
      ],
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
