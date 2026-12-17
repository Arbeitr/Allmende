import { NextResponse } from 'next/server'
import { getPayload } from 'payload'
import config from '@/payload.config'
import { createLimiter } from '@/lib/rate-limiter'
import { getClientIP } from '@/lib/rate-limiter'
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

import { createLogger } from '@/lib/logger'

import { withMetrics } from '@/lib/metrics'
const log = createLogger('offline-bundle')

export interface OfflineBrandBundle {
  brand: Brand
  colorPalettes: ColorPalette[]
  typographySpecs: TypographySpec[]
  logoSets: LogoSet[]
  imageryGuidelines: ImageryGuideline[]
  iconographyGuidelines: IconographyGuideline[]
  layoutSystems: LayoutSystem[]
  guidelines: Guideline[]
  /** Total documents per collection, so the UI can detect incomplete copies */
  totalDocs: Record<string, number>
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

function isSameOriginPath(url: string): boolean {
  return url.startsWith('/') && !url.startsWith('//')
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
      // Same-origin only: other `url` fields (e.g. moodboard links) are external pages, not cacheable media
      if (obj.url && typeof obj.url === 'string' && isSameOriginPath(obj.url)) {
        urls.add(obj.url)
      }
      // Check for media object with filename in common media patterns
      if (obj.filename && typeof obj.filename === 'string' && obj.mimeType) {
        // This might be a Payload media object
        if (typeof obj.url === 'string' && isSameOriginPath(obj.url)) {
          urls.add(obj.url)
        }
      }
      // Recurse into object properties
      Object.values(obj).forEach((value) => extractMediaUrls(value, urls))
    }
  }

  return urls
}

// 20 bundle requests per minute per user (or IP when anonymous)
const bundleLimiter = createLimiter({ keyPrefix: 'offline_bundle', points: 20, duration: 60 })

// Short-lived per-user cache; keyed by user so access-controlled content is never shared
const BUNDLE_CACHE_TTL_MS = 60_000
const BUNDLE_CACHE_MAX = 100
const bundleCache = new Map<string, { expires: number; bundle: OfflineBrandBundle }>()

function getCachedBundle(key: string): OfflineBrandBundle | null {
  const hit = bundleCache.get(key)
  if (!hit) return null
  if (hit.expires < Date.now()) {
    bundleCache.delete(key)
    return null
  }
  return hit.bundle
}

function setCachedBundle(key: string, bundle: OfflineBrandBundle): void {
  const now = Date.now()
  for (const [k, v] of bundleCache) if (v.expires < now) bundleCache.delete(k)
  if (bundleCache.size >= BUNDLE_CACHE_MAX) {
    const oldest = bundleCache.keys().next().value
    if (oldest !== undefined) bundleCache.delete(oldest)
  }
  bundleCache.set(key, { expires: now + BUNDLE_CACHE_TTL_MS, bundle })
}

const RESPONSE_HEADERS = { 'Cache-Control': 'private, max-age=3600', Vary: 'Cookie' }

/**
 * GET /api/offline-bundle?brand=<slug>
 * Returns a denormalized bundle of all brand-related data for offline caching
 */
async function handleGET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const brandSlug = searchParams.get('brand')

    if (!brandSlug) {
      return NextResponse.json({ error: 'Brand slug is required' }, { status: 400 })
    }

    const payload = await getPayload({ config: await config })
    const { user } = await payload.auth({ headers: request.headers })

    const limiterKey = user ? `user:${user.id}` : `ip:${getClientIP(request)}`
    try {
      await bundleLimiter.consume(limiterKey)
    } catch (rateLimit) {
      const retryAfter = Math.ceil(
        ((rateLimit as { msBeforeNext?: number }).msBeforeNext ?? 60000) / 1000,
      )
      return NextResponse.json(
        { error: 'Too many requests. Please try again later.' },
        { status: 429, headers: { 'Retry-After': String(retryAfter) } },
      )
    }

    const cacheKey = `${limiterKey}:${brandSlug}`
    const cached = getCachedBundle(cacheKey)
    if (cached) return NextResponse.json(cached, { headers: RESPONSE_HEADERS })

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
        pagination: false,
        user,
        overrideAccess: false,
      }),
      payload.find({
        collection: 'typography-specs',
        where: { brand: { equals: brand.id } },
        depth: 2,
        pagination: false,
        user,
        overrideAccess: false,
      }),
      payload.find({
        collection: 'logo-sets',
        where: { brand: { equals: brand.id } },
        depth: 2,
        pagination: false,
        user,
        overrideAccess: false,
      }),
      payload.find({
        collection: 'imagery-guidelines',
        where: { brand: { equals: brand.id } },
        depth: 2,
        pagination: false,
        user,
        overrideAccess: false,
      }),
      payload.find({
        collection: 'iconography-guidelines',
        where: { brand: { equals: brand.id } },
        depth: 2,
        pagination: false,
        user,
        overrideAccess: false,
      }),
      payload.find({
        collection: 'layout-systems',
        where: { brand: { equals: brand.id } },
        depth: 2,
        pagination: false,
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
        pagination: false,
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
      totalDocs: {
        colorPalettes: colorPalettes.totalDocs,
        typographySpecs: typographySpecs.totalDocs,
        logoSets: logoSets.totalDocs,
        imageryGuidelines: imageryGuidelines.totalDocs,
        iconographyGuidelines: iconographyGuidelines.totalDocs,
        layoutSystems: layoutSystems.totalDocs,
        guidelines: guidelines.totalDocs,
      },
      mediaManifest: Array.from(mediaUrls),
      version: generateVersionHash(bundleData),
      generatedAt: new Date().toISOString(),
    }

    setCachedBundle(cacheKey, bundle)
    return NextResponse.json(bundle, { headers: RESPONSE_HEADERS })
  } catch (error) {
    log.error({ err: error }, 'Error generating offline bundle')
    return NextResponse.json({ error: 'Failed to generate offline bundle' }, { status: 500 })
  }
}

export const GET = withMetrics('/api/offline-bundle', handleGET)
