import { NextResponse } from 'next/server'
import { getPayload } from 'payload'
import config from '@/payload.config'
import type {
  Brand,
  ColorPalette,
  TypographySpec,
  LogoSet,
  ImageryGuideline,
  IconographyGuideline,
  LayoutSystem,
  Guideline,
} from '@/payload-types'

export interface OfflineBrandBundle {
  brand: Brand
  colorPalettes: ColorPalette[]
  typographySpecs: TypographySpec[]
  logoSets: LogoSet[]
  imageryGuidelines: ImageryGuideline[]
  iconographyGuidelines: IconographyGuideline[]
  layoutSystems: LayoutSystem[]
  guidelines: Guideline[]
  mediaManifest: string[]
  version: string
  generatedAt: string
}

/**
 * Generate a version hash from the bundle content
 */
function generateVersionHash(data: object): string {
  const str = JSON.stringify(data)
  let hash = 0
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i)
    hash = (hash << 5) - hash + char
    hash = hash & hash // Convert to 32bit integer
  }
  return Math.abs(hash).toString(16)
}

/**
 * Extract media URLs from various data structures
 */
function extractMediaUrls(data: unknown, urls: Set<string> = new Set()): Set<string> {
  if (!data) return urls

  if (typeof data === 'object') {
    if (Array.isArray(data)) {
      data.forEach((item) => extractMediaUrls(item, urls))
    } else {
      const obj = data as Record<string, unknown>
      // Check for media object with url property
      if (obj.url && typeof obj.url === 'string') {
        urls.add(obj.url)
      }
      // Check for media object with filename in common media patterns
      if (obj.filename && typeof obj.filename === 'string' && obj.mimeType) {
        // This might be a Payload media object
        if (obj.url) {
          urls.add(obj.url as string)
        }
      }
      // Recurse into object properties
      Object.values(obj).forEach((value) => extractMediaUrls(value, urls))
    }
  }

  return urls
}

/**
 * GET /api/offline-bundle?brand=<slug>
 * Returns a denormalized bundle of all brand-related data for offline caching
 */
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const brandSlug = searchParams.get('brand')

    if (!brandSlug) {
      return NextResponse.json({ error: 'Brand slug is required' }, { status: 400 })
    }

    const payload = await getPayload({ config: await config })
    const { user } = await payload.auth({ headers: request.headers })

    // Fetch brand with depth for nested relationships
    const brandResult = await payload.find({
      collection: 'brands',
      where: { slug: { equals: brandSlug } },
      depth: 2,
      limit: 1,
      user,
      overrideAccess: false,
    })

    if (brandResult.docs.length === 0) {
      return NextResponse.json({ error: 'Brand not found' }, { status: 404 })
    }

    const brand = brandResult.docs[0]

    // Fetch all related collections in parallel, enforcing the same user access control
    const [
      colorPalettes,
      typographySpecs,
      logoSets,
      imageryGuidelines,
      iconographyGuidelines,
      layoutSystems,
      guidelines,
    ] = await Promise.all([
      payload.find({
        collection: 'color-palettes',
        where: { brand: { equals: brand.id } },
        depth: 2,
        limit: 100,
        user,
        overrideAccess: false,
      }),
      payload.find({
        collection: 'typography-specs',
        where: { brand: { equals: brand.id } },
        depth: 2,
        limit: 100,
        user,
        overrideAccess: false,
      }),
      payload.find({
        collection: 'logo-sets',
        where: { brand: { equals: brand.id } },
        depth: 2,
        limit: 100,
        user,
        overrideAccess: false,
      }),
      payload.find({
        collection: 'imagery-guidelines',
        where: { brand: { equals: brand.id } },
        depth: 2,
        limit: 100,
        user,
        overrideAccess: false,
      }),
      payload.find({
        collection: 'iconography-guidelines',
        where: { brand: { equals: brand.id } },
        depth: 2,
        limit: 100,
        user,
        overrideAccess: false,
      }),
      payload.find({
        collection: 'layout-systems',
        where: { brand: { equals: brand.id } },
        depth: 2,
        limit: 100,
        user,
        overrideAccess: false,
      }),
      payload.find({
        collection: 'guidelines',
        where: {
          and: [
            { brand: { equals: brand.id } },
            // Only include public guidelines for offline (not internal-only)
            {
              or: [{ visibility: { equals: 'public' } }, { visibility: { exists: false } }],
            },
          ],
        },
        depth: 2,
        limit: 100,
        user,
        overrideAccess: false,
      }),
    ])

    // Build the bundle
    const bundleData = {
      brand,
      colorPalettes: colorPalettes.docs,
      typographySpecs: typographySpecs.docs,
      logoSets: logoSets.docs,
      imageryGuidelines: imageryGuidelines.docs,
      iconographyGuidelines: iconographyGuidelines.docs,
      layoutSystems: layoutSystems.docs,
      guidelines: guidelines.docs,
    }

    // Extract all media URLs for precaching
    const mediaUrls = extractMediaUrls(bundleData)

    const bundle: OfflineBrandBundle = {
      ...bundleData,
      mediaManifest: Array.from(mediaUrls),
      version: generateVersionHash(bundleData),
      generatedAt: new Date().toISOString(),
    }

    return NextResponse.json(bundle, {
      headers: {
        'Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400',
      },
    })
  } catch (error) {
    console.error('Error generating offline bundle:', error)
    return NextResponse.json({ error: 'Failed to generate offline bundle' }, { status: 500 })
  }
}
