import type { CollectionConfig, Where } from 'payload'
import { appendCopyOnDuplicate } from '@/lib/hooks/appendCopyOnDuplicate'
import { getAccessibleBrandIds } from '@/lib/access/brand-access'
import { isSubAdminOrAbove } from '@/lib/access/roles'

export const Guidelines: CollectionConfig = {
  slug: 'guidelines',
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'category', 'visibility', 'order', 'updatedAt'],
    description: 'Brand guidelines and documentation pages',
  },
  access: {
    read: async ({ req }) => {
      // Admins see everything
      if (isSubAdminOrAbove(req.user)) return true

      // Get accessible brand IDs for brand scoping
      const brandIds = await getAccessibleBrandIds(req)
      const brandConstraint: Where = {
        or: [{ brand: { in: brandIds } }, { brand: { exists: false } }],
      }

      // Creators see all visibility levels, but brand-scoped
      if (req.user?.role === 'creator') return brandConstraint

      // Authenticated users: public + authenticated visibility, brand-scoped
      if (req.user) {
        return {
          and: [{ visibility: { in: ['public', 'authenticated'] } }, brandConstraint],
        }
      }

      // Anonymous: public visibility only, brand-scoped
      return {
        and: [{ visibility: { equals: 'public' } }, brandConstraint],
      }
    },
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
      name: 'title',
      type: 'text',
      required: true,
      hooks: { beforeDuplicate: [appendCopyOnDuplicate] },
      label: 'Page Title',
    },
    {
      name: 'slug',
      type: 'text',
      required: true,
      unique: true,
      label: 'URL Slug',
      admin: {
        description: 'URL-friendly identifier (e.g., "logo-usage")',
      },
    },
    {
      name: 'category',
      type: 'select',
      required: true,
      options: [
        { label: 'Brand Overview', value: 'overview' },
        { label: 'Logo', value: 'logo' },
        { label: 'Colors', value: 'colors' },
        { label: 'Typography', value: 'typography' },
        { label: 'Imagery', value: 'imagery' },
        { label: 'Voice & Tone', value: 'voice-tone' },
        { label: 'Templates', value: 'templates' },
        { label: 'Resources', value: 'resources' },
        { label: 'Contact', value: 'contact' },
      ],
    },
    {
      name: 'visibility',
      type: 'select',
      required: true,
      defaultValue: 'authenticated',
      options: [
        {
          label: 'Public (Anyone)',
          value: 'public',
        },
        {
          label: 'Authenticated (Logged-in users)',
          value: 'authenticated',
        },
        {
          label: 'Internal (Admin & Editor only)',
          value: 'internal',
        },
      ],
      admin: {
        description: 'Who can view this page',
      },
    },
    {
      name: 'excerpt',
      type: 'textarea',
      label: 'Excerpt',
      admin: {
        description: 'Brief summary shown in navigation and search results',
      },
    },
    {
      name: 'featuredImage',
      type: 'upload',
      relationTo: 'media',
      label: 'Featured Image',
    },
    {
      name: 'content',
      type: 'richText',
      required: true,
      label: 'Page Content',
    },
    {
      name: 'sections',
      type: 'array',
      label: 'Content Sections',
      admin: {
        description: 'Additional structured content blocks',
      },
      fields: [
        {
          name: 'sectionTitle',
          type: 'text',
          required: true,
          label: 'Section Title',
        },
        {
          name: 'sectionId',
          type: 'text',
          label: 'Section ID',
          admin: {
            description: 'For anchor links (auto-generated from title if empty)',
          },
        },
        {
          name: 'sectionContent',
          type: 'richText',
          label: 'Section Content',
        },
        {
          name: 'sectionType',
          type: 'select',
          defaultValue: 'text',
          options: [
            { label: 'Text', value: 'text' },
            { label: 'Color Palette Reference', value: 'color-palette' },
            { label: 'Typography Reference', value: 'typography' },
            { label: 'Logo Gallery', value: 'logo-gallery' },
            { label: 'Download Section', value: 'downloads' },
            { label: "Do & Don't", value: 'do-dont' },
            { label: 'Image Carousel', value: 'image-carousel' },
            { label: 'Personality Traits', value: 'personality-traits' },
            { label: 'Tonality Matrix', value: 'tonality-matrix' },
            { label: 'Imagery Guidelines', value: 'imagery-reference' },
            { label: 'Iconography Reference', value: 'iconography-reference' },
            { label: 'Layout System', value: 'layout-reference' },
            { label: 'Application Templates', value: 'template-gallery' },
            { label: 'Accessibility Info', value: 'accessibility-info' },
          ],
        },
        {
          name: 'colorPaletteRef',
          type: 'relationship',
          relationTo: 'color-palettes',
          hasMany: true,
          label: 'Color Palettes',
          admin: {
            condition: (data, siblingData) => siblingData?.sectionType === 'color-palette',
          },
        },
        {
          name: 'typographyRef',
          type: 'relationship',
          relationTo: 'typography-specs',
          hasMany: true,
          label: 'Typography Specs',
          admin: {
            condition: (data, siblingData) => siblingData?.sectionType === 'typography',
          },
        },
        {
          name: 'logoRef',
          type: 'relationship',
          relationTo: 'logo-sets',
          hasMany: true,
          label: 'Logo Sets',
          admin: {
            condition: (data, siblingData) => siblingData?.sectionType === 'logo-gallery',
          },
        },
        {
          name: 'imageryRef',
          type: 'relationship',
          relationTo: 'imagery-guidelines',
          label: 'Imagery Guidelines',
          admin: {
            condition: (data, siblingData) => siblingData?.sectionType === 'imagery-reference',
          },
        },
        {
          name: 'iconographyRef',
          type: 'relationship',
          relationTo: 'iconography-guidelines',
          label: 'Iconography Guidelines',
          admin: {
            condition: (data, siblingData) => siblingData?.sectionType === 'iconography-reference',
          },
        },
        {
          name: 'layoutRef',
          type: 'relationship',
          relationTo: 'layout-systems',
          label: 'Layout System',
          admin: {
            condition: (data, siblingData) => siblingData?.sectionType === 'layout-reference',
          },
        },
        {
          name: 'downloadableAssetsRef',
          type: 'relationship',
          relationTo: 'downloadable-assets',
          hasMany: true,
          label: 'Downloadable Assets',
          admin: {
            condition: (data, siblingData) => siblingData?.sectionType === 'template-gallery',
          },
        },
        {
          name: 'brandRef',
          type: 'relationship',
          relationTo: 'brands',
          label: 'Brand (for personality/tonality/accessibility)',
          admin: {
            condition: (data, siblingData) =>
              ['personality-traits', 'tonality-matrix', 'accessibility-info'].includes(
                siblingData?.sectionType || '',
              ),
            description:
              'Select the brand to display personality traits, tonality matrix, or accessibility info from',
          },
        },
        {
          name: 'downloads',
          type: 'array',
          label: 'Downloadable Files',
          admin: {
            condition: (data, siblingData) => siblingData?.sectionType === 'downloads',
          },
          fields: [
            {
              name: 'name',
              type: 'text',
              required: true,
              label: 'File Name',
            },
            {
              name: 'file',
              type: 'upload',
              relationTo: 'media',
              required: true,
            },
            {
              name: 'description',
              type: 'text',
              label: 'Description',
            },
          ],
        },
        {
          name: 'carouselItems',
          type: 'array',
          label: 'Carousel Slides',
          admin: {
            condition: (data, siblingData) => siblingData?.sectionType === 'image-carousel',
          },
          fields: [
            {
              name: 'image',
              type: 'upload',
              relationTo: 'media',
              required: true,
              label: 'Image',
            },
            {
              name: 'title',
              type: 'text',
              label: 'Slide Title',
            },
            {
              name: 'caption',
              type: 'text',
              label: 'Caption',
            },
          ],
        },
        {
          name: 'doDontItems',
          type: 'array',
          label: "Do & Don't Items",
          admin: {
            condition: (data, siblingData) => siblingData?.sectionType === 'do-dont',
          },
          fields: [
            {
              name: 'type',
              type: 'select',
              required: true,
              options: [
                { label: 'Do', value: 'do' },
                { label: "Don't", value: 'dont' },
              ],
            },
            {
              name: 'description',
              type: 'text',
              required: true,
            },
            {
              name: 'image',
              type: 'upload',
              relationTo: 'media',
              label: 'Example Image',
            },
          ],
        },
      ],
    },
    {
      name: 'relatedGuidelines',
      type: 'relationship',
      relationTo: 'guidelines',
      hasMany: true,
      label: 'Related Pages',
      admin: {
        description: 'Link to related guideline pages',
      },
    },
    {
      name: 'order',
      type: 'number',
      label: 'Sort Order',
      defaultValue: 0,
      admin: {
        description: 'Lower numbers appear first in navigation',
      },
    },
    {
      name: 'showInNav',
      type: 'checkbox',
      label: 'Show in Navigation',
      defaultValue: true,
    },
    {
      name: 'brand',
      type: 'relationship',
      relationTo: 'brands',
      label: 'Brand',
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
