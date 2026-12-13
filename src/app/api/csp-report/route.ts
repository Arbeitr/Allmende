/**
 * CSP violation report receiver (report-uri). Unauthenticated by design (browsers send
 * reports without credentials), so it only logs, is size-capped and rate-limited per IP.
 */

import { NextResponse } from 'next/server'
import { RateLimiterMemory } from 'rate-limiter-flexible'
import { getClientIP } from '@/lib/rate-limiter'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

const MAX_BODY_BYTES = 8 * 1024

const limiter = new RateLimiterMemory({ keyPrefix: 'csp_report', points: 30, duration: 60 })

const FIELDS = [
  'document-uri',
  'violated-directive',
  'effective-directive',
  'blocked-uri',
  'source-file',
  'line-number',
  'disposition',
] as const

export async function POST(request: Request) {
  try {
    await limiter.consume(getClientIP(request))
  } catch {
    return new NextResponse(null, { status: 429 })
  }

  const text = await request.text()
  if (text.length > MAX_BODY_BYTES) {
    return new NextResponse(null, { status: 413 })
  }

  try {
    const parsed = JSON.parse(text)
    const report = parsed?.['csp-report']
    if (report && typeof report === 'object') {
      const summary = Object.fromEntries(
        FIELDS.map((key) => [key, String(report[key] ?? '').slice(0, 300)]),
      )
      console.warn('[CSP] violation', JSON.stringify(summary))
    }
  } catch {
    return new NextResponse(null, { status: 400 })
  }

  return new NextResponse(null, { status: 204 })
}
