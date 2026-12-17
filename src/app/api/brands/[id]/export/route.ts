import { NextRequest } from 'next/server'
import { getPayload } from 'payload'
import config from '@payload-config'
import { isSubAdminOrAbove } from '@/lib/access/roles'
import { headers as getHeaders } from 'next/headers'
import { readFile } from 'fs/promises'
import path from 'path'
import { zipSync, strToU8 } from 'fflate'
import {
  EXPORT_SCHEMA,
  EXPORT_VERSION,
  extractMediaDocs,
  type BrandExportManifest,
  type MediaEntry,
} from '@/lib/brand-export'

import { createLogger } from '@/lib/logger'

import { withMetrics } from '@/lib/metrics'
const log = createLogger('export')

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

interface RouteParams {
  params: Promise<{ id: string }>
}

async function handleGET(_request: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params
    const payload = await getPayload({ config })
    const requestHeaders = await getHeaders()

    const { user } = await payload.auth({ headers: requestHeaders })

    if (!user || !isSubAdminOrAbove(user)) {
      return Response.json({ error: 'Forbidden' }, { status: 403 })
    }

    // Fetch the brand
    const brand = await payload.findByID({
      collection: 'brands',
      id,
      depth: 2,
      user,
      overrideAccess: false,
    })

    if (!brand) {
      return Response.json({ error: 'Brand not found' }, { status: 404 })
    }

    // Fetch all exportable collections in parallel
    const [
      colorPalettes,
      typographySpecs,
      logoSets,
      iconographyGuidelines,
      imageryGuidelines,
      layoutSystems,
      guidelines,
      moodboards,
      downloadableAssets,
    ] = await Promise.all([
      payload.find({
        collection: 'color-palettes',
        where: { brand: { equals: id } },
        depth: 2,
        limit: 0,
        user,
        overrideAccess: false,
      }),
      payload.find({
        collection: 'typography-specs',
        where: { brand: { equals: id } },
        depth: 2,
        limit: 0,
        user,
        overrideAccess: false,
      }),
      payload.find({
        collection: 'logo-sets',
        where: { brand: { equals: id } },
        depth: 2,
        limit: 0,
        user,
        overrideAccess: false,
      }),
      payload.find({
        collection: 'iconography-guidelines',
        where: { brand: { equals: id } },
        depth: 2,
        limit: 0,
        user,
        overrideAccess: false,
      }),
      payload.find({
        collection: 'imagery-guidelines',
        where: { brand: { equals: id } },
        depth: 2,
        limit: 0,
        user,
        overrideAccess: false,
      }),
      payload.find({
        collection: 'layout-systems',
        where: { brand: { equals: id } },
        depth: 2,
        limit: 0,
        user,
        overrideAccess: false,
      }),
      payload.find({
        collection: 'guidelines',
        where: { brand: { equals: id } },
        depth: 2,
        limit: 0,
        user,
        overrideAccess: false,
      }),
      payload.find({
        collection: 'moodboards',
        where: { brand: { equals: id } },
        depth: 2,
        limit: 0,
        user,
        overrideAccess: false,
      }),
      payload.find({
        collection: 'downloadable-assets',
        where: { brand: { equals: id } },
        depth: 2,
        limit: 0,
        user,
        overrideAccess: false,
      }),
    ])

    // Collect all unique media documents from the brand and all collections
    const allData = {
      brand,
      colorPalettes: colorPalettes.docs,
      typographySpecs: typographySpecs.docs,
      logoSets: logoSets.docs,
      iconographyGuidelines: iconographyGuidelines.docs,
      imageryGuidelines: imageryGuidelines.docs,
      layoutSystems: layoutSystems.docs,
      guidelines: guidelines.docs,
      moodboards: moodboards.docs,
      downloadableAssets: downloadableAssets.docs,
    }

    const mediaMap = extractMediaDocs(allData)

    // Build media entries list and read files from disk
    const mediaEntries: MediaEntry[] = []
    const mediaFiles: Record<string, Uint8Array> = {}

    for (const [, mediaDoc] of mediaMap) {
      if (!mediaDoc.filename) continue

      const mediaEntry: MediaEntry = {
        id: String(mediaDoc.id),
        filename: mediaDoc.filename,
        alt: mediaDoc.alt ?? '',
        mimeType: mediaDoc.mimeType ?? '',
        filesize: mediaDoc.filesize,
      }
      mediaEntries.push(mediaEntry)

      const filePath = path.join(process.cwd(), 'media', mediaDoc.filename)
      try {
        const fileBuffer = await readFile(filePath)
        mediaFiles[`media/${mediaDoc.filename}`] = fileBuffer
      } catch {
        log.warn({ filename: mediaDoc.filename }, 'Media file not found, skipping')
      }
    }

    // Build the manifest
    const manifest: BrandExportManifest = {
      schema: EXPORT_SCHEMA,
      version: EXPORT_VERSION,
      exportedAt: new Date().toISOString(),
      brand: brand,
      collections: {
        colorPalettes: colorPalettes.docs,
        typographySpecs: typographySpecs.docs,
        logoSets: logoSets.docs,
        iconographyGuidelines: iconographyGuidelines.docs,
        imageryGuidelines: imageryGuidelines.docs,
        layoutSystems: layoutSystems.docs,
        guidelines: guidelines.docs,
        moodboards: moodboards.docs,
        downloadableAssets: downloadableAssets.docs,
      },
      media: mediaEntries,
    }

    // Build the ZIP
    const zipEntries: Record<string, Uint8Array> = {
      'manifest.json': strToU8(JSON.stringify(manifest, null, 2)),
      ...mediaFiles,
    }

    const zipBuffer = zipSync(zipEntries, { level: 6 })

    const date = new Date().toISOString().slice(0, 10)
    const slug = brand.slug ?? id
    const filename = `brand-${slug}-${date}.zip`

    return new Response(zipBuffer, {
      status: 200,
      headers: {
        'Content-Type': 'application/zip',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Content-Length': String(zipBuffer.byteLength),
      },
    })
  } catch (error) {
    log.error({ err: error }, 'Error')
    return Response.json({ error: 'Export failed' }, { status: 500 })
  }
}

export const GET = withMetrics('/api/brands/[id]/export', handleGET)
