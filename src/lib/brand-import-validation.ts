import { z } from 'zod'
import { EXPORT_SCHEMA, EXPORT_VERSION } from '@/lib/brand-export'

export const IMPORT_MAX_ZIP_BYTES =
  (Number(process.env.BRAND_IMPORT_MAX_ZIP_MB) || 100) * 1024 * 1024
export const IMPORT_MAX_UNCOMPRESSED_BYTES =
  (Number(process.env.BRAND_IMPORT_MAX_UNCOMPRESSED_MB) || 500) * 1024 * 1024
export const IMPORT_MAX_ENTRIES = Number(process.env.BRAND_IMPORT_MAX_ENTRIES) || 2000
export const IMPORT_MAX_MANIFEST_BYTES = 20 * 1024 * 1024

const idSchema = z.union([z.string(), z.number()])
const docSchema = z.looseObject({ id: idSchema.optional() })

/** Plain file names only — no separators, traversal or hidden files. */
const safeFilename = z
  .string()
  .min(1)
  .max(255)
  .refine((v) => !/[\\/\0]/.test(v) && !v.startsWith('.') && v !== '..', {
    message: 'Unsafe media filename',
  })

const docs = z.array(docSchema).default([])

export const manifestSchema = z.object({
  schema: z.literal(EXPORT_SCHEMA),
  version: z.literal(EXPORT_VERSION),
  exportedAt: z.string().optional(),
  brand: z.looseObject({ id: idSchema }),
  collections: z.object({
    colorPalettes: docs,
    typographySpecs: docs,
    logoSets: docs,
    iconographyGuidelines: docs,
    imageryGuidelines: docs,
    layoutSystems: docs,
    guidelines: docs,
    moodboards: docs,
    downloadableAssets: docs,
  }),
  media: z
    .array(
      z.object({
        id: idSchema.transform(String),
        filename: safeFilename,
        alt: z.string().max(1000).optional().default(''),
      }),
    )
    .max(IMPORT_MAX_ENTRIES)
    .default([]),
})

export type ValidatedManifest = z.infer<typeof manifestSchema>

/** Brand fields that only a super-admin may set; dropped for everyone else. */
const SUPER_ADMIN_ONLY_BRAND_FIELDS = [
  'accessLevel',
  'unlistedMembersOnly',
  'members',
  'maxTemplates',
  'maxStorageMB',
  'createdBy',
]

/**
 * Prepares the brand doc for creation. Non-super-admins cannot choose visibility,
 * membership or quotas through the manifest; imported brands start private.
 */
export function restrictBrandFields(
  brand: Record<string, unknown>,
  isSuperAdmin: boolean,
  userId: number | string,
): Record<string, unknown> {
  const result = { ...brand }
  if (isSuperAdmin) {
    result.members = []
    return result
  }
  for (const key of SUPER_ADMIN_ONLY_BRAND_FIELDS) delete result[key]
  result.accessLevel = 'private'
  result.members = [userId]
  return result
}
