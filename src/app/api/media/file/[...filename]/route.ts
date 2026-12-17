import { NextRequest, NextResponse } from 'next/server'
import { getPayload } from 'payload'
import config from '@payload-config'
import { headers as getHeaders } from 'next/headers'
import { auth } from '@/lib/auth'
import { mediaSecurityHeaders } from '@/lib/media-security-headers'
import { getVariant, parseVariantParams, RESIZABLE_TYPES } from '@/lib/media-variants'
import { readFile } from 'fs/promises'
import { existsSync } from 'fs'
import path from 'path'

import { createLogger } from '@/lib/logger'

import { withMetrics } from '@/lib/metrics'
const log = createLogger('filename')

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

interface RouteParams {
  params: Promise<{ filename: string[] }>
}

function getMimeType(filename: string): string {
  const ext = path.extname(filename).toLowerCase()
  const types: Record<string, string> = {
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
    '.gif': 'image/gif',
    '.webp': 'image/webp',
    '.svg': 'image/svg+xml',
    '.avif': 'image/avif',
    '.ico': 'image/x-icon',
    '.pdf': 'application/pdf',
    '.zip': 'application/zip',
    '.eps': 'application/postscript',
    '.woff2': 'font/woff2',
    '.woff': 'font/woff',
    '.ttf': 'font/ttf',
    '.otf': 'font/otf',
  }
  return types[ext] ?? 'application/octet-stream'
}

async function handleGET(request: NextRequest, { params }: RouteParams) {
  try {
    const { filename: segments } = await params

    // Build and validate filesystem path to prevent path traversal
    const mediaBase = path.join(process.cwd(), 'media')
    const filePath = path.join(mediaBase, ...segments)
    if (!filePath.startsWith(mediaBase + path.sep) && filePath !== mediaBase) {
      return NextResponse.json({ error: 'Bad Request' }, { status: 400 })
    }

    if (!existsSync(filePath)) {
      return NextResponse.json({ error: 'Not Found' }, { status: 404 })
    }

    const requestHeaders = await getHeaders()
    const payload = await getPayload({ config })
    const { user: payloadUser } = await payload.auth({ headers: requestHeaders })

    // Fallback: brand portal users authenticate via better-auth, which issues its own
    // session cookie. payload.auth() only reads Payload's JWT cookie — not better-auth
    // sessions — so without this fallback those users would be treated as anonymous.
    let user = payloadUser
    if (!user) {
      const betterAuthSession = await auth.api.getSession({ headers: requestHeaders })
      if (betterAuthSession?.user?.email) {
        const found = await payload.find({
          collection: 'users',
          where: { email: { equals: betterAuthSession.user.email } },
          limit: 1,
          depth: 0,
          overrideAccess: true,
        })
        // better-auth owns the role (e.g. yunohost_setup); never trust a stale Payload copy
        user = found.docs[0]
          ? ({
              ...found.docs[0],
              role: betterAuthSession.user.role ?? found.docs[0].role,
            } as typeof payloadUser)
          : null
      }
    }

    // The filename is always the last segment (same for originals and size variants)
    const filename = segments[segments.length - 1]

    // Locate the media document — check the original filename and all size variant
    // filenames (e.g. uuid-300x300.jpg is stored in sizes.thumbnail.filename, not filename)
    const result = await payload.find({
      collection: 'media',
      where: {
        or: [
          { filename: { equals: filename } },
          { 'sizes.thumbnail.filename': { equals: filename } },
          { 'sizes.card.filename': { equals: filename } },
          { 'sizes.hero.filename': { equals: filename } },
        ],
      },
      limit: 1,
      depth: 0,
      overrideAccess: true,
    })

    if (result.docs.length === 0) {
      return NextResponse.json({ error: 'Not Found' }, { status: 404 })
    }

    const mediaDoc = result.docs[0]

    // Re-check with the caller's identity — payload runs mediaRead which enforces
    // brand visibility (admin / authenticated brand member / public-unlisted anon)
    let accessible
    try {
      accessible = await payload.findByID({
        collection: 'media',
        id: mediaDoc.id,
        depth: 0,
        overrideAccess: false,
        user: user ?? undefined,
      })
    } catch {
      // mediaRead returned false (e.g. yunohost_setup role)
      return NextResponse.json(
        { error: 'Forbidden', message: 'You do not have access to this file' },
        { status: 403 },
      )
    }

    if (!accessible) {
      return NextResponse.json(
        { error: 'Forbidden', message: 'You do not have access to this file' },
        { status: 403 },
      )
    }

    const mimeType = getMimeType(filename)

    // Parsed only after the access check so unauthorized callers can't probe or trigger resizes.
    const variant = parseVariantParams(new URL(request.url).searchParams)
    if (!variant.ok) {
      return NextResponse.json({ error: 'Bad Request', message: 'Invalid w/q' }, { status: 400 })
    }

    if (variant.width !== null && RESIZABLE_TYPES.has(mimeType)) {
      try {
        const { buffer, contentType } = await getVariant({
          sourcePath: filePath,
          filename,
          width: variant.width,
          mimeType,
          acceptsWebp: (request.headers.get('accept') ?? '').includes('image/webp'),
        })
        return new Response(new Uint8Array(buffer), {
          status: 200,
          headers: {
            'Content-Type': contentType,
            'Content-Length': String(buffer.length),
            'Cache-Control': 'private, max-age=3600',
            Vary: 'Accept',
            ...mediaSecurityHeaders(contentType),
          },
        })
      } catch (error) {
        log.warn({ err: error }, 'Resize failed, serving original')
      }
    }

    const fileBuffer = await readFile(filePath)

    return new Response(fileBuffer, {
      status: 200,
      headers: {
        'Content-Type': mimeType,
        'Content-Length': String(fileBuffer.length),
        'Cache-Control': 'private, max-age=3600',
        ...mediaSecurityHeaders(mimeType),
      },
    })
  } catch (error) {
    log.error({ err: error }, 'Serving error')
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 })
  }
}

export const GET = withMetrics('/api/media/file/[...filename]', handleGET)
