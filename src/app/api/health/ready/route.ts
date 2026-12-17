import config from '@payload-config'
import { sql, type PostgresAdapter } from '@payloadcms/db-postgres'
import { NextResponse } from 'next/server'
import { getPayload } from 'payload'

import { createLogger } from '@/lib/logger'
import { metrics } from '@/lib/metrics'

const log = createLogger('ready')

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

const DB_TIMEOUT_MS = 2000

async function pingDatabase(): Promise<boolean> {
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    const payload = await getPayload({ config })
    const db = payload.db as unknown as PostgresAdapter
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error('Database ping timed out')), DB_TIMEOUT_MS)
    })
    await Promise.race([db.drizzle.execute(sql`select 1`), timeout])
    return true
  } catch (error) {
    log.error({ err: error }, 'Database check failed')
    return false
  } finally {
    clearTimeout(timer)
  }
}

/** Readiness check including the database; /api/health stays a cheap liveness check. */
export async function GET() {
  const dbOk = await pingDatabase()
  metrics.dbUp.set(dbOk ? 1 : 0)

  return NextResponse.json(
    { status: dbOk ? 'ok' : 'error', db: dbOk ? 'ok' : 'unreachable', timestamp: Date.now() },
    {
      status: dbOk ? 200 : 503,
      headers: { 'Cache-Control': 'no-store, no-cache, must-revalidate' },
    },
  )
}
