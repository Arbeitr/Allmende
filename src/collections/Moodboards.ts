import type { CollectionConfig } from 'payload'
import { appendCopyOnDuplicate } from '@/lib/hooks/appendCopyOnDuplicate'
import { brandScopedRead } from '@/lib/access/brand-access'

export const Moodboards: CollectionConfig = {
  slug: 'moodboards',
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'brand', 'status', 'updatedAt'],
    description: 'Brand moodboards — curated visual reference boards',
    group: 'Assets',
  },
  access: {
    read: brandScopedRead,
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
      label: { en: 'Name', de: 'Name' },
      admin: {
        description: { en: 'e.g. "Summer Campaign 2026"', de: 'z.B. "Sommerkampagne 2026"' },
      },
    },
    {
      name: 'description',
      type: 'textarea',
      label: { en: 'Description', de: 'Beschreibung' },
      admin: {
        description: {
          en: 'Describe the mood, theme, or purpose of this board.',
          de: 'Beschreibe die Stimmung, das Thema oder den Zweck dieses Boards.',
        },
      },
    },
    {
      name: 'brand',
      type: 'relationship',
      relationTo: 'brands',
      required: true,
      label: { en: 'Brand', de: 'Marke' },
      index: true,
      admin: {
        description: { en: 'The brand this moodboard belongs to.', de: 'Die Marke dieses Boards.' },
      },
    },
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'draft',
      label: { en: 'Status', de: 'Status' },
      options: [
        { label: { en: 'Draft', de: 'Entwurf' }, value: 'draft' },
        { label: { en: 'Published', de: 'Veröffentlicht' }, value: 'published' },
      ],
      admin: {
        position: 'sidebar',
      },
    },
    {
      name: 'items',
      type: 'array',
      label: { en: 'Board Items', de: 'Board-Elemente' },
      minRows: 0,
      maxRows: 50,
      admin: {
        description: {
          en: 'Add images, colors, logos, or text to the moodboard.',
          de: 'Füge Bilder, Farben, Logos oder Text zum Moodboard hinzu.',
        },
      },
      fields: [
        {
          name: 'itemType',
          type: 'select',
          required: true,
          label: { en: 'Item Type', de: 'Element-Typ' },
          options: [
            { label: { en: 'Image', de: 'Bild' }, value: 'image' },
            { label: { en: 'Color Palette', de: 'Farbpalette' }, value: 'colorPalette' },
            { label: { en: 'Logo', de: 'Logo' }, value: 'logo' },
            { label: { en: 'Text', de: 'Text' }, value: 'text' },
          ],
        },
        // Image
        {
          name: 'media',
          type: 'relationship',
          relationTo: 'media',
          label: { en: 'Image', de: 'Bild' },
          admin: {
            condition: (_data, siblingData) => siblingData?.itemType === 'image',
            description: {
              en: 'Select an image from the media library.',
              de: 'Bild aus Medienbibliothek auswählen.',
            },
          },
        },
        // Color palette
        {
          name: 'colorPalette',
          type: 'relationship',
          relationTo: 'color-palettes',
          label: { en: 'Color Palette', de: 'Farbpalette' },
          admin: {
            condition: (_data, siblingData) => siblingData?.itemType === 'colorPalette',
          },
        },
        {
          name: 'colorId',
          type: 'text',
          label: { en: 'Single Color', de: 'Einzelfarbe' },
          admin: {
            condition: (_data, siblingData) => siblingData?.itemType === 'colorPalette',
            components: {
              Field: '/components/admin/MoodboardColorPicker#MoodboardColorPicker',
            },
          },
        },
        // Logo
        {
          name: 'logo',
          type: 'relationship',
          relationTo: 'logo-sets',
          label: { en: 'Logo', de: 'Logo' },
          admin: {
            condition: (_data, siblingData) => siblingData?.itemType === 'logo',
          },
        },
        // Text
        {
          name: 'textContent',
          type: 'textarea',
          label: { en: 'Text Content', de: 'Textinhalt' },
          admin: {
            condition: (_data, siblingData) => siblingData?.itemType === 'text',
            description: { en: 'The text to display on the board.', de: 'Der anzuzeigende Text.' },
          },
        },
        {
          name: 'textStyle',
          type: 'select',
          label: { en: 'Text Style', de: 'Textstil' },
          defaultValue: 'body',
          options: [
            {
              label: { en: 'Heading / Keyword', de: 'Überschrift / Schlagwort' },
              value: 'heading',
            },
            { label: { en: 'Quote', de: 'Zitat' }, value: 'quote' },
            { label: { en: 'Body / Note', de: 'Fließtext / Notiz' }, value: 'body' },
          ],
          admin: {
            condition: (_data, siblingData) => siblingData?.itemType === 'text',
          },
        },
        // Shared
        {
          name: 'caption',
          type: 'text',
          label: { en: 'Caption', de: 'Beschriftung' },
          admin: {
            description: {
              en: 'Optional label shown on hover (image, logo) or below (color).',
              de: 'Optionale Beschriftung beim Hover (Bild, Logo) oder darunter (Farbe).',
            },
            condition: (_data, siblingData) =>
              ['image', 'colorPalette', 'logo'].includes(siblingData?.itemType || ''),
          },
        },
        {
          name: 'size',
          type: 'select',
          label: { en: 'Cell Size', de: 'Zellgröße' },
          defaultValue: 'medium',
          options: [
            { label: { en: 'Small (1×1)', de: 'Klein (1×1)' }, value: 'small' },
            { label: { en: 'Medium (2×1)', de: 'Mittel (2×1)' }, value: 'medium' },
            { label: { en: 'Large (2×2)', de: 'Groß (2×2)' }, value: 'large' },
          ],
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
  timestamps: true,
}
