import { NextResponse } from 'next/server'
import { getPayload } from 'payload'
import config from '@payload-config'
import { readFile } from 'fs/promises'
import { existsSync } from 'fs'
import path from 'path'
import type { Media } from '@/payload-types'
import { mediaSecurityHeaders } from '@/lib/media-security-headers'

import { createLogger } from '@/lib/logger'

import { withMetrics } from '@/lib/metrics'
const log = createLogger('platform-logo')

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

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
  }
  return types[ext] ?? 'application/octet-stream'
}

// Public — serves the platform logo without brand-scoped access control.
// Access control is intentional: this is a global asset, not a brand-specific file.
async function handleGET() {
  try {
    const payload = await getPayload({ config })

    const settings = await payload.findGlobal({ slug: 'platform-settings', depth: 1 })

    const platformLogo = settings.platformLogo
    if (!platformLogo || typeof platformLogo !== 'object') {
      return NextResponse.json({ error: 'No platform logo configured' }, { status: 404 })
    }

    const logo = platformLogo as Media
    if (!logo.filename) {
      return NextResponse.json({ error: 'Not Found' }, { status: 404 })
    }

    // Reject any filename that contains path separators to prevent traversal
    const basename = path.basename(logo.filename)
    if (basename !== logo.filename) {
      return NextResponse.json({ error: 'Bad Request' }, { status: 400 })
    }

    const mediaBase = path.join(process.cwd(), 'media')
    const filePath = path.join(mediaBase, basename)
    if (!filePath.startsWith(mediaBase + path.sep)) {
      return NextResponse.json({ error: 'Bad Request' }, { status: 400 })
    }

    if (!existsSync(filePath)) {
      return NextResponse.json({ error: 'Not Found' }, { status: 404 })
    }

    const fileBuffer = await readFile(filePath)
    const mimeType = getMimeType(basename)

    return new Response(fileBuffer, {
      status: 200,
      headers: {
        'Content-Type': mimeType,
        'Content-Length': String(fileBuffer.length),
        // Long browser cache — URL includes ?v= derived from updatedAt, so changes bust it
        'Cache-Control': 'public, max-age=604800, stale-while-revalidate=86400',
        ...mediaSecurityHeaders(mimeType),
      },
    })
  } catch (error) {
    log.error({ err: error }, 'Serving error')
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 })
  }
}

export const GET = withMetrics('/api/platform-logo', handleGET)
