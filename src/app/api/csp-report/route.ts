/**
 * CSP violation report receiver (report-uri). Unauthenticated by design (browsers send
 * reports without credentials), so it only logs, is size-capped and rate-limited per IP.
 */

import { NextResponse } from 'next/server'
import { getClientIP, createLimiter } from '@/lib/rate-limiter'

import { createLogger } from '@/lib/logger'

import { withMetrics } from '@/lib/metrics'
const log = createLogger('csp-report')

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

const MAX_BODY_BYTES = 8 * 1024

const limiter = createLimiter({ keyPrefix: 'csp_report', points: 30, duration: 60 })

const FIELDS = [
  'document-uri',
  'violated-directive',
  'effective-directive',
  'blocked-uri',
  'source-file',
  'line-number',
  'disposition',
] as const

async function handlePOST(request: Request) {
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
      log.warn({ event: 'csp.violation', ...summary }, 'CSP violation')
    }
  } catch {
    return new NextResponse(null, { status: 400 })
  }

  return new NextResponse(null, { status: 204 })
}

export const POST = withMetrics('/api/csp-report', handlePOST)
