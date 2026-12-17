import { Pool } from 'pg'

let _pool: Pool | null = null

/** Shared raw pg pool for tables outside Payload (pending sessions, rate limits, TOTP replay). */
export function getPool(): Pool {
  if (!_pool) {
    _pool = new Pool({ connectionString: process.env.DATABASE_URI })
  }
  return _pool
}
