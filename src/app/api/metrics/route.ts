import { NextResponse } from 'next/server'
import { metrics } from '@/lib/metrics'
import { hasObservabilityToken } from '@/lib/observability-auth'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

/** Prometheus scrape endpoint. Disabled unless METRICS_TOKEN is set; also blocked at Caddy. */
export async function GET(request: Request) {
  if (!process.env.METRICS_TOKEN) return new NextResponse(null, { status: 404 })
  if (!hasObservabilityToken(request)) return new NextResponse(null, { status: 401 })

  return new NextResponse(await metrics.registry.metrics(), {
    headers: {
      'Content-Type': metrics.registry.contentType,
      'Cache-Control': 'no-store',
    },
  })
}
