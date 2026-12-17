import { type NextRequest } from 'next/server'
import { getPayload } from 'payload'
import config from '@payload-config'
import { isSubAdminOrAbove, isSuperAdmin } from '@/lib/access/roles'
import { headers as getHeaders } from 'next/headers'
import { unzipSync, strFromU8 } from 'fflate'
import { EXPORT_SCHEMA, EXPORT_VERSION } from '@/lib/brand-export'
import {
  IMPORT_MAX_ENTRIES,
  IMPORT_MAX_MANIFEST_BYTES,
  IMPORT_MAX_UNCOMPRESSED_BYTES,
  IMPORT_MAX_ZIP_BYTES,
  manifestSchema,
  restrictBrandFields,
} from '@/lib/brand-import-validation'
import {
  normalizeLegacyIconography,
  normalizeLegacyLayoutSystem,
  remapDoc,
  type AllIdMaps,
} from '@/lib/brand-import'

import { createLogger } from '@/lib/logger'

import { withMetrics } from '@/lib/metrics'
const log = createLogger('import')

class ImportLimitError extends Error {}

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

async function handlePOST(request: NextRequest) {
  try {
    const payload = await getPayload({ config })
    const requestHeaders = await getHeaders()

    const { user } = await payload.auth({ headers: requestHeaders })

    if (!user || !isSubAdminOrAbove(user)) {
      return Response.json({ error: 'Forbidden' }, { status: 403 })
    }

    // Parse multipart form data
    const formData = await request.formData()
    const file = formData.get('file') as File | null
    const brandName = formData.get('brandName') as string | null
    const brandSlug = formData.get('brandSlug') as string | null

    if (!file || !brandName || !brandSlug) {
      return Response.json(
        { error: 'Missing required fields: file, brandName, brandSlug' },
        { status: 400 },
      )
    }

    if (
      brandName.length > 200 ||
      !/^[a-z0-9][a-z0-9-]*$/.test(brandSlug) ||
      brandSlug.length > 100
    ) {
      return Response.json(
        { error: 'Invalid brand name or slug (slug: lowercase letters, digits and hyphens)' },
        { status: 400 },
      )
    }

    if (file.size > IMPORT_MAX_ZIP_BYTES) {
      return Response.json(
        { error: `ZIP exceeds the ${IMPORT_MAX_ZIP_BYTES / 1024 / 1024} MB limit` },
        { status: 413 },
      )
    }

    // Unzip the archive, enforcing entry-count and uncompressed-size limits before inflating
    const zipBuffer = new Uint8Array(await file.arrayBuffer())
    let zipEntries: ReturnType<typeof unzipSync>
    let entryCount = 0
    let totalSize = 0
    try {
      zipEntries = unzipSync(zipBuffer, {
        filter: (entry) => {
          entryCount++
          totalSize += entry.originalSize
          if (entryCount > IMPORT_MAX_ENTRIES) throw new ImportLimitError('Too many files in ZIP')
          if (totalSize > IMPORT_MAX_UNCOMPRESSED_BYTES) {
            throw new ImportLimitError('ZIP is too large when uncompressed')
          }
          if (entry.name === 'manifest.json' && entry.originalSize > IMPORT_MAX_MANIFEST_BYTES) {
            throw new ImportLimitError('manifest.json is too large')
          }
          return true
        },
      })
    } catch (err) {
      if (err instanceof ImportLimitError) {
        return Response.json({ error: err.message }, { status: 413 })
      }
      return Response.json({ error: 'Invalid ZIP file' }, { status: 400 })
    }

    // Parse and validate manifest
    const manifestEntry = zipEntries['manifest.json']
    if (!manifestEntry) {
      return Response.json({ error: 'manifest.json not found in ZIP' }, { status: 400 })
    }

    let rawManifest: unknown
    try {
      rawManifest = JSON.parse(strFromU8(manifestEntry))
    } catch {
      return Response.json({ error: 'Failed to parse manifest.json' }, { status: 400 })
    }

    const rawMeta = rawManifest as { schema?: unknown; version?: unknown } | null
    if (rawMeta?.schema !== EXPORT_SCHEMA || rawMeta?.version !== EXPORT_VERSION) {
      return Response.json(
        {
          error: `Incompatible export format. Expected schema="${EXPORT_SCHEMA}" version="${EXPORT_VERSION}", got schema="${String(rawMeta?.schema)}" version="${String(rawMeta?.version)}"`,
        },
        { status: 400 },
      )
    }

    const parsed = manifestSchema.safeParse(rawManifest)
    if (!parsed.success) {
      return Response.json(
        {
          error: 'Invalid manifest.json',
          details: parsed.error.issues.slice(0, 10).map((i) => `${i.path.join('.')}: ${i.message}`),
        },
        { status: 400 },
      )
    }
    const manifest = parsed.data

    // Everything created below runs with the caller's permissions
    const asUser = { user, overrideAccess: false } as const
    const created: { collection: string; id: number | string }[] = []
    const failures: { collection: string; name: string; error: string }[] = []
    const describeError = (err: unknown) => (err instanceof Error ? err.message : String(err))

    // Import is all-or-nothing: remove everything created so far and report why
    const abort = async () => {
      for (const { collection, id } of [...created].reverse()) {
        try {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          await payload.delete({ collection: collection as any, id, overrideAccess: true })
        } catch (err) {
          log.warn({ detail: err, collection, id }, 'Rollback failed for')
        }
      }
      return Response.json(
        { success: false, error: 'Import failed; no changes were kept', failures },
        { status: 422 },
      )
    }

    // Initialise ID maps
    const allMaps: AllIdMaps = {
      media: new Map(),
      brands: new Map(),
      'color-palettes': new Map(),
      'typography-specs': new Map(),
      'logo-sets': new Map(),
      'iconography-guidelines': new Map(),
      'imagery-guidelines': new Map(),
      'layout-systems': new Map(),
      guidelines: new Map(),
      moodboards: new Map(),
      'downloadable-assets': new Map(),
    }

    // ── Phase 1: Upload media files ──────────────────────────────────────────
    // File type is detected from content by the Media collection hook, not the manifest.
    let mediaCount = 0
    for (const mediaEntry of manifest.media) {
      const fileData = zipEntries[`media/${mediaEntry.filename}`]
      if (!fileData) {
        failures.push({
          collection: 'media',
          name: mediaEntry.filename,
          error: 'File missing in ZIP',
        })
        continue
      }

      try {
        const newMedia = await payload.create({
          collection: 'media',
          data: {
            alt: mediaEntry.alt || mediaEntry.filename,
            folder: 'imported',
          },
          file: {
            data: Buffer.from(fileData),
            mimetype: 'application/octet-stream',
            name: mediaEntry.filename,
            size: fileData.byteLength,
          },
          ...asUser,
        })
        created.push({ collection: 'media', id: newMedia.id })
        allMaps.media.set(mediaEntry.id, String(newMedia.id))
        mediaCount++
      } catch (err) {
        failures.push({
          collection: 'media',
          name: mediaEntry.filename,
          error: describeError(err),
        })
      }
    }

    if (failures.length > 0) return await abort()

    // ── Phase 2: Create Brand ────────────────────────────────────────────────
    const cleanBrand = remapDoc(manifest.brand as unknown as Record<string, unknown>, allMaps)
    // Override with admin-provided name/slug; only the importing non-admin becomes a member
    cleanBrand.name = brandName
    cleanBrand.slug = brandSlug
    const brandData = restrictBrandFields(cleanBrand, isSuperAdmin(user), user.id)

    // featuredMoodboard references a moodboard that doesn't exist yet (created in Phase 3).
    // Save the original ID and create the brand without it; patch after moodboards are imported.
    const rawFeaturedMoodboard = manifest.brand.featuredMoodboard as unknown
    const originalFeaturedMoodboardId = rawFeaturedMoodboard
      ? String(
          typeof rawFeaturedMoodboard === 'object' && rawFeaturedMoodboard !== null
            ? (rawFeaturedMoodboard as Record<string, unknown>).id
            : rawFeaturedMoodboard,
        )
      : null
    delete brandData.featuredMoodboard

    let newBrand: { id: number; slug?: string | null }
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      newBrand = await payload.create({
        collection: 'brands',
        data: brandData as any,
        ...asUser,
      })
      created.push({ collection: 'brands', id: newBrand.id })
      allMaps.brands.set(String(manifest.brand.id), String(newBrand.id))

      // Media was uploaded before the brand existed; assign it so visibility follows the brand
      if (allMaps.media.size > 0) {
        await payload.update({
          collection: 'media',
          where: { id: { in: [...allMaps.media.values()].map(Number) } },
          data: { brand: newBrand.id },
          depth: 0,
          ...asUser,
        })
      }
    } catch (err) {
      failures.push({ collection: 'brands', name: brandName, error: describeError(err) })
      return await abort()
    }

    // ── Phase 3: Create sub-collections in dependency order ──────────────────
    const stats: Record<string, number> = {
      media: mediaCount,
      colorPalettes: 0,
      typographySpecs: 0,
      logoSets: 0,
      iconographyGuidelines: 0,
      imageryGuidelines: 0,
      layoutSystems: 0,
      guidelines: 0,
      moodboards: 0,
      downloadableAssets: 0,
    }

    // Helper: import a list of docs into a collection
    async function importCollection(
      collectionSlug: keyof typeof allMaps,
      docs: unknown[],
      statKey: string,
    ) {
      for (const doc of docs) {
        try {
          const clean = remapDoc(doc as Record<string, unknown>, allMaps)
          clean.brand = newBrand.id
          const oldId = (doc as Record<string, unknown>).id as string
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const newDoc = await payload.create({
            collection: collectionSlug as any,
            data: clean as any,
            ...asUser,
          })
          created.push({ collection: collectionSlug, id: newDoc.id })
          allMaps[collectionSlug].set(oldId, String(newDoc.id))
          stats[statKey]++
        } catch (err) {
          const d = doc as Record<string, unknown>
          failures.push({
            collection: collectionSlug,
            name: String(d.name ?? d.title ?? d.id ?? ''),
            error: describeError(err),
          })
        }
      }
    }

    await importCollection('color-palettes', manifest.collections.colorPalettes, 'colorPalettes')
    await importCollection(
      'typography-specs',
      manifest.collections.typographySpecs,
      'typographySpecs',
    )
    await importCollection('logo-sets', manifest.collections.logoSets, 'logoSets')
    await importCollection(
      'iconography-guidelines',
      manifest.collections.iconographyGuidelines.map((doc) =>
        normalizeLegacyIconography(doc as unknown as Record<string, unknown>),
      ),
      'iconographyGuidelines',
    )
    await importCollection(
      'imagery-guidelines',
      manifest.collections.imageryGuidelines,
      'imageryGuidelines',
    )
    await importCollection(
      'layout-systems',
      manifest.collections.layoutSystems.map((doc) =>
        normalizeLegacyLayoutSystem(doc as unknown as Record<string, unknown>),
      ),
      'layoutSystems',
    )
    await importCollection('guidelines', manifest.collections.guidelines, 'guidelines')
    await importCollection('moodboards', manifest.collections.moodboards, 'moodboards')

    // Patch featuredMoodboard now that moodboards have been imported
    if (originalFeaturedMoodboardId) {
      const newMoodboardId = allMaps.moodboards.get(originalFeaturedMoodboardId)
      if (newMoodboardId) {
        try {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          await payload.update({
            collection: 'brands',
            id: newBrand.id,
            data: { featuredMoodboard: newMoodboardId } as any,
            ...asUser,
          })
        } catch (err) {
          failures.push({
            collection: 'brands',
            name: 'featuredMoodboard',
            error: describeError(err),
          })
        }
      }
    }

    await importCollection(
      'downloadable-assets',
      manifest.collections.downloadableAssets,
      'downloadableAssets',
    )

    if (failures.length > 0) return await abort()

    return Response.json({
      success: true,
      brandId: String(newBrand.id),
      brandSlug: newBrand.slug,
      stats,
    })
  } catch (error) {
    log.error({ err: error }, 'Error')
    const message = error instanceof Error ? error.message : String(error)
    return Response.json({ error: `Import failed: ${message}` }, { status: 500 })
  }
}

export const POST = withMetrics('/api/brands/import', handlePOST)
