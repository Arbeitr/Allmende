/**
 * OIDC SSO Pending Sessions
 *
 * Raw PostgreSQL table (NOT a Payload collection) for the OIDC 2FA flow.
 *
 * Flow:
 * 1. User completes OIDC login (Branch A: already has 2FA)
 * 2. finalize route: signs out better-auth session, creates pending record, sets cookie
 * 3. User enters TOTP on /auth/yunohost/2fa
 * 4. complete route: verifies TOTP, creates proper session, removes pending record
 */

import { createHash } from 'crypto'
import { getPool } from '@/lib/db-pool'

export interface PendingSession {
  id: string
  userId: string
  createdAt: Date
  expiresAt: Date
  invitationId?: number | null
  brandId?: number | null
}

/**
 * Create a pending session record and return the pendingId.
 * Optionally store invitation context for automatic role/brand assignment.
 */
export async function createPendingSession(
  userId: string,
  invitationId?: number,
  brandId?: number,
): Promise<string> {
  const { randomUUID } = await import('crypto')
  const id = randomUUID()
  const expiresAt = new Date(Date.now() + 5 * 60 * 1000) // 5 minutes

  const pool = getPool()
  await pool.query(
    `INSERT INTO yunohost_pending_sessions (id, user_id, created_at, expires_at, invitation_id, brand_id)
     VALUES ($1, $2, now(), $3, $4, $5)`,
    [id, userId, expiresAt, invitationId ?? null, brandId ?? null],
  )
  return id
}

/**
 * Look up a pending session by ID.
 * Returns null if not found or expired.
 */
export async function getPendingSession(id: string): Promise<PendingSession | null> {
  const pool = getPool()
  const result = await pool.query<{
    id: string
    user_id: string
    created_at: Date
    expires_at: Date
    invitation_id: number | null
    brand_id: number | null
  }>(
    `SELECT id, user_id, created_at, expires_at, invitation_id, brand_id
     FROM yunohost_pending_sessions
     WHERE id = $1 AND expires_at > now()`,
    [id],
  )

  if (result.rows.length === 0) return null

  const row = result.rows[0]
  return {
    id: row.id,
    userId: row.user_id,
    createdAt: row.created_at,
    expiresAt: row.expires_at,
    invitationId: row.invitation_id,
    brandId: row.brand_id,
  }
}

/**
 * Delete a pending session after use.
 */
export async function deletePendingSession(id: string): Promise<void> {
  const pool = getPool()
  await pool.query(`DELETE FROM yunohost_pending_sessions WHERE id = $1`, [id])
}

/**
 * Clean up expired pending sessions (call occasionally).
 */
export async function cleanupExpiredPendingSessions(): Promise<void> {
  const pool = getPool()
  await pool.query(`DELETE FROM yunohost_pending_sessions WHERE expires_at <= now()`)
}

/**
 * Look up the TOTP secret for a user from better-auth's twoFactor table.
 * Returns null if 2FA is not enabled.
 */
export async function getUserTotpSecret(userId: string): Promise<string | null> {
  const pool = getPool()
  const result = await pool.query<{ secret: string }>(
    `SELECT secret FROM "twoFactor" WHERE "userId" = $1 LIMIT 1`,
    [userId],
  )
  if (result.rows.length === 0) return null
  return result.rows[0].secret
}

/**
 * Count active (non-expired) pending sessions.
 */
export async function countActivePendingSessions(): Promise<number> {
  const pool = getPool()
  const result = await pool.query<{ count: string }>(
    `SELECT COUNT(*)::text AS count FROM yunohost_pending_sessions WHERE expires_at > now()`,
  )
  return parseInt(result.rows[0].count, 10)
}

const TOTP_REPLAY_TTL_SEC = 90

/**
 * Atomically record a TOTP code as used. Returns false if the code was already
 * used by this user within the replay window. Shared across instances; throws on DB
 * errors so callers can fail closed.
 */
export async function claimTotpCode(userId: string, code: string): Promise<boolean> {
  const pool = getPool()
  const codeHash = createHash('sha256').update(`${userId}:${code}`).digest('hex')
  await pool.query(`DELETE FROM yunohost_used_totp WHERE expires_at <= now()`)
  const result = await pool.query(
    `INSERT INTO yunohost_used_totp (user_id, code_hash, expires_at)
     VALUES ($1, $2, now() + make_interval(secs => $3))
     ON CONFLICT (user_id, code_hash) DO NOTHING`,
    [userId, codeHash, TOTP_REPLAY_TTL_SEC],
  )
  return (result.rowCount ?? 0) > 0
}

/**
 * Check whether a TOTP code was already used (without claiming it).
 */
export async function isTotpCodeUsed(userId: string, code: string): Promise<boolean> {
  const pool = getPool()
  const codeHash = createHash('sha256').update(`${userId}:${code}`).digest('hex')
  const result = await pool.query(
    `SELECT 1 FROM yunohost_used_totp WHERE user_id = $1 AND code_hash = $2 AND expires_at > now()`,
    [userId, codeHash],
  )
  return result.rows.length > 0
}
