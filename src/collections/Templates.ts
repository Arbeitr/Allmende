import type { CollectionConfig, Where } from 'payload'
import { appendCopyOnDuplicate } from '@/lib/hooks/appendCopyOnDuplicate'
import { getAccessibleBrandIds } from '@/lib/access/brand-access'
import { isSubAdminOrAbove } from '@/lib/access/roles'
import { cleanupOrphanedThumbnail } from '@/lib/hooks/cleanupThumbnail'
import { logActivity } from '@/lib/activity-log'
import { checkTemplateQuota } from '@/lib/quotas'

export const Templates: CollectionConfig = {
  slug: 'templates',
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'category', 'format', 'status', 'updatedAt'],
    description: 'Marketing templates for brand-compliant content creation',
    components: {
      views: {
        edit: {
          builder: {
            Component: '/components/admin/TemplateBuilder#TemplateBuilder',
            path: '/builder',
            tab: {
              href: '/builder',
              label: 'Visual Builder',
            },
          },
        },
      },
    },
  },
  access: {
    read: async ({ req }) => {
      // Admin and sub-admin can see all
      if (isSubAdminOrAbove(req.user)) return true

      const brandIds = await getAccessibleBrandIds(req)
      const brandConstraint: Where = {
        or: [{ brand: { in: brandIds } }, { brand: { exists: false } }],
      }

      // Unauthenticated users cannot see templates
      if (!req.user) return false

      // Authenticated users see published or their own, brand-scoped
      return {
        and: [
          {
            or: [{ status: { equals: 'published' } }, { createdBy: { equals: req.user.id } }],
          },
          brandConstraint,
        ],
      } as Where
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
  fields: [
    {
      name: 'name',
      type: 'text',
      required: true,
      hooks: { beforeDuplicate: [appendCopyOnDuplicate] },
      label: 'Template Name',
    },
    {
      name: 'description',
      type: 'textarea',
      label: 'Description',
      admin: {
        description: 'Brief description of the template purpose',
      },
    },
    {
      name: 'thumbnail',
      type: 'upload',
      relationTo: 'media',
      label: 'Thumbnail Preview',
      admin: {
        description:
          'Preview image shown in template library. Auto-generated from canvas if enabled.',
        condition: (data) => data?.autoGeneratePreview === false,
      },
    },
    {
      name: 'autoGeneratePreview',
      type: 'checkbox',
      label: 'Auto-generate Preview',
      defaultValue: true,
      admin: {
        description:
          'Automatically generate thumbnail from canvas content. Disable to upload a custom thumbnail.',
      },
    },
    {
      name: 'regeneratePreview',
      type: 'ui',
      admin: {
        components: {
          Field: '/components/admin/RegeneratePreviewButton#RegeneratePreviewButton',
        },
        condition: (data) => data?.autoGeneratePreview !== false,
      },
    },
    {
      name: 'category',
      type: 'select',
      required: true,
      options: [
        { label: 'Social Media', value: 'social-media' },
        { label: 'Print', value: 'print' },
        { label: 'Presentation', value: 'presentation' },
        { label: 'Email', value: 'email' },
        { label: 'Web Banner', value: 'web-banner' },
        { label: 'Document', value: 'document' },
        { label: 'Signage', value: 'signage' },
        { label: 'Other', value: 'other' },
      ],
    },
    {
      name: 'subcategory',
      type: 'text',
      label: 'Subcategory',
      admin: {
        description: 'e.g., "Instagram Post", "LinkedIn Banner", "Business Card"',
      },
    },
    {
      name: 'tags',
      type: 'array',
      label: 'Tags',
      admin: {
        description: 'Keywords for search',
      },
      fields: [
        {
          name: 'tag',
          type: 'text',
          required: true,
        },
      ],
    },
    {
      name: 'format',
      type: 'group',
      label: 'Canvas Format',
      fields: [
        {
          name: 'width',
          type: 'number',
          required: true,
          label: 'Width (px)',
          admin: {
            description: 'Canvas width in pixels',
          },
        },
        {
          name: 'height',
          type: 'number',
          required: true,
          label: 'Height (px)',
          admin: {
            description: 'Canvas height in pixels',
          },
        },
        {
          name: 'preset',
          type: 'select',
          label: 'Size Preset',
          options: [
            { label: 'Instagram Post (1080×1080)', value: 'instagram-post' },
            { label: 'Instagram Story (1080×1920)', value: 'instagram-story' },
            { label: 'Facebook Post (1200×630)', value: 'facebook-post' },
            { label: 'LinkedIn Post (1200×627)', value: 'linkedin-post' },
            { label: 'LinkedIn Banner (1584×396)', value: 'linkedin-banner' },
            { label: 'Twitter Post (1200×675)', value: 'twitter-post' },
            { label: 'YouTube Thumbnail (1280×720)', value: 'youtube-thumbnail' },
            { label: 'A4 Portrait (2480×3508)', value: 'a4-portrait' },
            { label: 'A4 Landscape (3508×2480)', value: 'a4-landscape' },
            { label: 'US Letter (2550×3300)', value: 'us-letter' },
            { label: 'Business Card (1050×600)', value: 'business-card' },
            { label: 'Custom', value: 'custom' },
          ],
        },
        {
          name: 'dpi',
          type: 'number',
          label: 'DPI',
          defaultValue: 72,
          admin: {
            description: 'Dots per inch (72 for web, 300 for print)',
          },
        },
      ],
    },
    {
      name: 'canvasData',
      type: 'json',
      required: true,
      label: 'Fabric.js Canvas JSON',
      admin: {
        description: 'The Fabric.js canvas serialization data',
      },
    },
    {
      name: 'editableElements',
      type: 'array',
      label: 'Editable Elements Configuration',
      admin: {
        description: 'Define which elements users can edit and how',
      },
      fields: [
        {
          name: 'elementId',
          type: 'text',
          required: true,
          label: 'Element ID',
          admin: {
            description: 'The Fabric.js object name/id',
          },
        },
        {
          name: 'elementType',
          type: 'select',
          required: true,
          options: [
            { label: 'Text', value: 'text' },
            { label: 'Image', value: 'image' },
            { label: 'Shape', value: 'shape' },
            { label: 'Group', value: 'group' },
          ],
        },
        {
          name: 'label',
          type: 'text',
          label: 'Display Label',
          admin: {
            description: 'Friendly name shown to users',
          },
        },
        {
          name: 'permissions',
          type: 'group',
          label: 'Edit Permissions',
          fields: [
            {
              name: 'canEditContent',
              type: 'checkbox',
              label: 'Can Edit Content',
              defaultValue: true,
              admin: {
                description: 'Text content or image replacement',
              },
            },
            {
              name: 'canMove',
              type: 'checkbox',
              label: 'Can Move',
              defaultValue: false,
            },
            {
              name: 'canResize',
              type: 'checkbox',
              label: 'Can Resize',
              defaultValue: false,
            },
            {
              name: 'canRotate',
              type: 'checkbox',
              label: 'Can Rotate',
              defaultValue: false,
            },
            {
              name: 'canChangeColor',
              type: 'checkbox',
              label: 'Can Change Color',
              defaultValue: false,
            },
            {
              name: 'canChangeFont',
              type: 'checkbox',
              label: 'Can Change Font',
              defaultValue: false,
            },
          ],
        },
        {
          name: 'constraints',
          type: 'group',
          label: 'Constraints',
          fields: [
            {
              name: 'allowedColors',
              type: 'relationship',
              relationTo: 'color-palettes',
              hasMany: true,
              label: 'Allowed Color Palettes',
              admin: {
                description: 'Restrict to specific brand colors',
              },
            },
            {
              name: 'allowedFonts',
              type: 'relationship',
              relationTo: 'typography-specs',
              hasMany: true,
              label: 'Allowed Typography',
              admin: {
                description: 'Restrict to specific brand fonts',
              },
            },
            {
              name: 'maxCharacters',
              type: 'number',
              label: 'Max Characters',
              admin: {
                description: 'Character limit for text elements',
              },
            },
            {
              name: 'minFontSize',
              type: 'number',
              label: 'Min Font Size',
            },
            {
              name: 'maxFontSize',
              type: 'number',
              label: 'Max Font Size',
            },
            {
              name: 'aspectRatioLocked',
              type: 'checkbox',
              label: 'Lock Aspect Ratio',
              defaultValue: true,
              admin: {
                description: 'For images: maintain proportions when resizing',
              },
            },
          ],
        },
      ],
    },
    {
      name: 'lockedElements',
      type: 'array',
      label: 'Locked Elements',
      admin: {
        description: 'Elements that cannot be edited by users',
      },
      fields: [
        {
          name: 'elementId',
          type: 'text',
          required: true,
          label: 'Element ID',
        },
        {
          name: 'reason',
          type: 'text',
          label: 'Lock Reason',
          admin: {
            description: 'Why this element is locked (shown to users)',
          },
        },
      ],
    },
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'draft',
      options: [
        { label: 'Draft', value: 'draft' },
        { label: 'Published', value: 'published' },
        { label: 'Archived', value: 'archived' },
      ],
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
      admin: {
        readOnly: true,
      },
    },
  ],
  hooks: {
    beforeChange: [
      async ({ req, data, operation }) => {
        if (operation === 'create') {
          if (req.user) {
            data.createdBy = req.user.id
          }
          // Enforce template quota per brand
          const brandId = data.brand as number | undefined
          if (brandId) {
            await checkTemplateQuota(req, brandId)
          }
        }
        return data
      },
    ],
    afterChange: [
      async ({ doc, operation, req, context }) => {
        // Compensating quota re-check: if two concurrent creates both passed beforeChange,
        // the second one to commit will see count > max here and self-delete.
        if (operation === 'create' && !context.skipQuotaRecheck) {
          const brandId = typeof doc.brand === 'object' ? doc.brand?.id : doc.brand
          if (brandId) {
            try {
              await checkTemplateQuota(req, brandId)
            } catch {
              // Quota exceeded after commit — roll back by deleting this doc
              await req.payload.delete({
                collection: 'templates',
                id: doc.id,
                req,
                context: { skipQuotaRecheck: true, skipBrandCascade: true },
              })
              throw new Error(
                `Template creation rejected: quota exceeded. Please contact your administrator.`,
              )
            }
          }
        }

        await logActivity(req, {
          action: operation === 'create' ? 'create' : 'update',
          collection: 'templates',
          documentId: doc.id,
          summary: `Template "${doc.name}" ${operation === 'create' ? 'created' : 'updated'}`,
        })
        return doc
      },
      async ({ doc, previousDoc, req, context }) => {
        if (context.skipThumbnailCleanup) return doc

        const oldId =
          typeof previousDoc?.thumbnail === 'object'
            ? previousDoc?.thumbnail?.id
            : previousDoc?.thumbnail
        const newId = typeof doc.thumbnail === 'object' ? doc.thumbnail?.id : doc.thumbnail

        if (oldId && oldId !== newId) {
          await cleanupOrphanedThumbnail(req, oldId, 'thumbnails')
        }

        return doc
      },
    ],
    afterDelete: [
      async ({ req, id, doc }) => {
        await logActivity(req, {
          action: 'delete',
          collection: 'templates',
          documentId: id,
          summary: `Template "${(doc as Record<string, unknown>)?.name ?? id}" deleted`,
        })
      },
    ],
    beforeDelete: [
      async ({ req, id, context }) => {
        if (context.skipThumbnailCleanup) return

        const template = await req.payload.findByID({
          collection: 'templates',
          id,
          depth: 0,
          req,
        })

        const thumbnailId =
          typeof template.thumbnail === 'object' ? template.thumbnail?.id : template.thumbnail

        if (thumbnailId) {
          await cleanupOrphanedThumbnail(req, thumbnailId, 'thumbnails')
        }
      },
    ],
  },
}
