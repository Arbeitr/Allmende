import { Forbidden, type CollectionConfig } from 'payload'
import { randomUUID } from 'crypto'
import path from 'path'
import { isCreatorOrAbove } from '@/lib/access/roles'
import { checkStorageQuota } from '@/lib/quotas'
import {
  brandScopedWriteAccess,
  enforceBrandMembership,
  mediaRead,
} from '@/lib/access/brand-access'
import { deleteVariantsFor } from '@/lib/media-variants'
import {
  ALLOWED_UPLOAD_MIME_TYPES,
  validateAndSanitizeUpload,
  type UploadFile,
} from '@/lib/upload-validation'

export const Media: CollectionConfig = {
  slug: 'media',
  admin: {
    defaultColumns: ['filename', 'alt', 'folder', 'createdAt'],
    group: 'Assets',
  },
  access: {
    read: mediaRead,
    ...brandScopedWriteAccess({ allowUnbranded: true }),
  },
  hooks: {
    beforeOperation: [
      async ({ args, operation, overrideAccess }) => {
        if ((operation === 'create' || operation === 'update') && args.req?.file) {
          // Payload runs this hook before access control, so don't parse files for callers it will reject
          if (!overrideAccess && !isCreatorOrAbove(args.req.user)) {
            throw new Forbidden(args.req.t)
          }
          const ext = path.extname(args.req.file.name)
          // Validate on the original name (extension must match the real content)
          await validateAndSanitizeUpload(args.req.file as UploadFile)
          args.req.file.name = `${randomUUID()}${ext}`
        }
        return args
      },
    ],
    beforeChange: [
      enforceBrandMembership,
      async ({ req, data, operation }) => {
        if (operation === 'create' && req.user) data.createdBy = req.user.id
        if (operation === 'create') {
          const brandId = data?.brand as number | undefined
          const filesize = (req.file?.size ?? data?.filesize ?? 0) as number
          if (brandId && filesize > 0) {
            await checkStorageQuota(req, brandId, filesize)
          }
        }
        return data
      },
    ],
    afterDelete: [
      async ({ doc, req }) => {
        try {
          await deleteVariantsFor([
            doc.filename,
            doc.sizes?.thumbnail?.filename,
            doc.sizes?.card?.filename,
            doc.sizes?.hero?.filename,
          ])
        } catch (error) {
          req.payload.logger.warn(`[Media] Failed to remove cached variants: ${error}`)
        }
      },
    ],
  },
  fields: [
    {
      name: 'alt',
      type: 'text',
      required: true,
      label: 'Alt Text',
      admin: {
        description: 'Describe the image for accessibility',
      },
    },
    {
      name: 'folder',
      type: 'text',
      label: 'Folder',
      admin: {
        description: 'Organize assets into folders (e.g., logos, icons, photos)',
      },
    },
    {
      name: 'tags',
      type: 'array',
      label: 'Tags',
      fields: [
        {
          name: 'tag',
          type: 'text',
        },
      ],
    },
    {
      name: 'description',
      type: 'textarea',
      label: 'Description',
    },
    {
      name: 'brand',
      type: 'relationship',
      relationTo: 'brands',
      label: 'Brand',
      admin: {
        position: 'sidebar',
        description:
          'Controls who can see this file (members of private brands only) and counts toward the brand storage quota. Filled automatically when the file is used in a brand document.',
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
  upload: {
    staticDir: 'media',
    mimeTypes: ALLOWED_UPLOAD_MIME_TYPES,
    imageSizes: [
      {
        name: 'thumbnail',
        width: 300,
        height: 300,
        position: 'centre',
      },
      {
        name: 'card',
        width: 600,
        height: 400,
        position: 'centre',
      },
      {
        name: 'hero',
        width: 1920,
        height: 1080,
        position: 'centre',
      },
    ],
  },
}
