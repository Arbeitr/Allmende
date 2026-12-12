import { type NextRequest } from 'next/server'
import { getPayload } from 'payload'
import config from '@payload-config'
import { isSubAdminOrAbove, isSuperAdmin } from '@/lib/access/roles'
import { headers as getHeaders } from 'next/headers'
import { unzipSync, strFromU8 } from 'fflate'
import { EXPORT_SCHEMA, EXPORT_VERSION, type BrandExportManifest } from '@/lib/brand-export'
import {
  normalizeLegacyIconography,
  normalizeLegacyLayoutSystem,
  remapDoc,
  type AllIdMaps,
} from '@/lib/brand-import'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

export async function POST(request: NextRequest) {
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

    // Unzip the archive
    const zipBuffer = new Uint8Array(await file.arrayBuffer())
    let zipEntries: ReturnType<typeof unzipSync>
    try {
      zipEntries = unzipSync(zipBuffer)
    } catch {
      return Response.json({ error: 'Invalid ZIP file' }, { status: 400 })
    }

    // Parse and validate manifest
    const manifestEntry = zipEntries['manifest.json']
    if (!manifestEntry) {
      return Response.json({ error: 'manifest.json not found in ZIP' }, { status: 400 })
    }

    let manifest: BrandExportManifest
    try {
      manifest = JSON.parse(strFromU8(manifestEntry)) as BrandExportManifest
    } catch {
      return Response.json({ error: 'Failed to parse manifest.json' }, { status: 400 })
    }

    if (manifest.schema !== EXPORT_SCHEMA || manifest.version !== EXPORT_VERSION) {
      return Response.json(
        {
          error: `Incompatible export format. Expected schema="${EXPORT_SCHEMA}" version="${EXPORT_VERSION}", got schema="${manifest.schema}" version="${manifest.version}"`,
        },
        { status: 400 },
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
    let mediaCount = 0
    for (const mediaEntry of manifest.media) {
      const zipPath = `media/${mediaEntry.filename}`
      const fileData = zipEntries[zipPath]
      if (!fileData) {
        console.warn(`[Brand Import] Media file missing in ZIP: ${zipPath}, skipping`)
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
            mimetype: mediaEntry.mimeType,
            name: mediaEntry.filename,
            size: fileData.byteLength,
          },
        })
        allMaps.media.set(mediaEntry.id, String(newMedia.id))
        mediaCount++
      } catch (err) {
        console.warn(`[Brand Import] Failed to upload media ${mediaEntry.filename}:`, err)
      }
    }

    // ── Phase 2: Create Brand ────────────────────────────────────────────────
    const cleanBrand = remapDoc(manifest.brand as unknown as Record<string, unknown>, allMaps)
    // Override with admin-provided name/slug; only the importing non-admin becomes a member
    cleanBrand.name = brandName
    cleanBrand.slug = brandSlug
    cleanBrand.members = isSuperAdmin(user) ? [] : [user.id]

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
    delete cleanBrand.featuredMoodboard

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const newBrand = await payload.create({
      collection: 'brands',
      data: cleanBrand as any,
    })
    allMaps.brands.set(String(manifest.brand.id), String(newBrand.id))

    // Media was uploaded before the brand existed; assign it so visibility follows the brand
    if (allMaps.media.size > 0) {
      await payload.update({
        collection: 'media',
        where: { id: { in: [...allMaps.media.values()].map(Number) } },
        data: { brand: newBrand.id },
        depth: 0,
      })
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
          const created = await payload.create({
            collection: collectionSlug as any,
            data: clean as any,
          })
          allMaps[collectionSlug].set(oldId, String(created.id))
          stats[statKey]++
        } catch (err) {
          console.warn(`[Brand Import] Failed to create ${collectionSlug} doc:`, err)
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
          })
        } catch (err) {
          console.warn('[Brand Import] Failed to restore featuredMoodboard:', err)
        }
      }
    }

    await importCollection(
      'downloadable-assets',
      manifest.collections.downloadableAssets,
      'downloadableAssets',
    )

    return Response.json({
      success: true,
      brandId: String(newBrand.id),
      brandSlug: newBrand.slug,
      stats,
    })
  } catch (error) {
    console.error('[Brand Import] Error:', error)
    const message = error instanceof Error ? error.message : String(error)
    return Response.json({ error: `Import failed: ${message}` }, { status: 500 })
  }
}
