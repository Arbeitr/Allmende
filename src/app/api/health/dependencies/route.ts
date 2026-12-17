import config from '@payload-config'
import { sql, type PostgresAdapter } from '@payloadcms/db-postgres'
import { NextResponse } from 'next/server'
import { getPayload } from 'payload'
import { createLogger } from '@/lib/logger'
import { hasObservabilityToken } from '@/lib/observability-auth'

const log = createLogger('health-dependencies')

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

const TIMEOUT_MS = 3000

type CheckResult = 'ok' | 'error' | 'not_configured'

async function withTimeout<T>(work: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('timed out')), TIMEOUT_MS)
  })
  try {
    return await Promise.race([work, timeout])
  } finally {
    clearTimeout(timer)
  }
}

async function checkDatabase(): Promise<CheckResult> {
  try {
    const payload = await getPayload({ config })
    const db = payload.db as unknown as PostgresAdapter
    await withTimeout(db.drizzle.execute(sql`select 1`))
    return 'ok'
  } catch (error) {
    log.warn({ err: error }, 'Database check failed')
    return 'error'
  }
}

// Runs real Payload queries (schema, adapter, collection config), not just a connection ping
async function checkPayloadQuery(): Promise<CheckResult> {
  try {
    const payload = await getPayload({ config })
    await withTimeout(
      Promise.all([
        payload.find({ collection: 'brands', limit: 1, depth: 0, pagination: false }),
        payload.find({ collection: 'templates', limit: 1, depth: 0, pagination: false }),
      ]),
    )
    return 'ok'
  } catch (error) {
    log.warn({ err: error }, 'Payload query check failed')
    return 'error'
  }
}

async function checkUrl(name: string, url: string | undefined): Promise<CheckResult> {
  if (!url) return 'not_configured'
  try {
    // Any HTTP response proves reachability; only network failures and 5xx count as down
    const response = await withTimeout(
      fetch(url, { method: 'GET', redirect: 'manual', cache: 'no-store' }),
    )
    return response.status < 500 ? 'ok' : 'error'
  } catch (error) {
    log.warn({ err: error, dependency: name }, 'Dependency check failed')
    return 'error'
  }
}

function discoveryUrl(base: string | undefined): string | undefined {
  return base ? `${base.replace(/\/$/, '')}/.well-known/openid-configuration` : undefined
}

/**
 * Dependency status for the status page (Uptime Kuma): database, Payload queries, WordPress and Pocket-ID.
 * Requires `Authorization: Bearer <METRICS_TOKEN>`; returns 503 if a configured dependency is down.
 */
export async function GET(request: Request) {
  if (!process.env.METRICS_TOKEN) return new NextResponse(null, { status: 404 })
  if (!hasObservabilityToken(request)) return new NextResponse(null, { status: 401 })

  const [database, payloadQuery, wordpress, pocketId] = await Promise.all([
    checkDatabase(),
    checkPayloadQuery(),
    checkUrl('wordpress', process.env.WORDPRESS_URL),
    checkUrl('pocket-id', discoveryUrl(process.env.POCKET_ID_URL)),
  ])
  const checks = { database, payloadQuery, wordpress, pocketId }
  const healthy = Object.values(checks).every((result) => result !== 'error')

  return NextResponse.json(
    { status: healthy ? 'ok' : 'error', checks, timestamp: Date.now() },
    { status: healthy ? 200 : 503, headers: { 'Cache-Control': 'no-store' } },
  )
}
