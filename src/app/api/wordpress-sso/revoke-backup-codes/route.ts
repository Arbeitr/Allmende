import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { headers } from 'next/headers'
import { getPayload } from 'payload'
import config from '@payload-config'
import { z } from 'zod'
import { getPlatformSettings, resolveSettings } from '@/lib/platform-settings'
import { isSuperAdmin } from '@/lib/access/roles'
import { syncEmergencyCredentialsToWordPress } from '@/lib/wordpress-sync'
import { getClientIP } from '@/lib/rate-limiter'

import { withMetrics } from '@/lib/metrics'
export const dynamic = 'force-dynamic'

const bodySchema = z.union([
  z.object({ email: z.string().email() }),
  z.object({ all: z.literal(true) }),
])

/**
 * POST /api/wordpress-sso/revoke-backup-codes
 *
 * Revokes WordPress emergency backup codes by pushing an empty hash list to the
 * WordPress plugin. Body: `{ email }` for one user or `{ all: true }` for everyone.
 * Super-admin only.
 */
async function handlePOST(request: Request) {
  const { wordpressSsoEnabled } = resolveSettings(await getPlatformSettings())
  if (!wordpressSsoEnabled) {
    return NextResponse.json({ error: 'Feature disabled' }, { status: 403 })
  }

  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  if (!isSuperAdmin(session.user)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const parsed = bodySchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: 'Provide { email } or { all: true }' }, { status: 400 })
  }

  const payload = await getPayload({ config })
  let emails: string[]

  if ('email' in parsed.data) {
    emails = [parsed.data.email]
  } else {
    emails = []
    for (let page = 1; ; page++) {
      const users = await payload.find({
        collection: 'users',
        select: { email: true },
        depth: 0,
        limit: 200,
        page,
      })
      emails.push(...users.docs.map((user) => user.email))
      if (!users.hasNextPage) break
    }
  }

  let revoked = 0
  const failed: string[] = []
  for (const email of emails) {
    const result = await syncEmergencyCredentialsToWordPress({
      email,
      backupCodeHashes: [],
      backupCodeSalt: '',
    })
    if (!result.success) failed.push(email)
    else if (result.action !== 'not_found' && result.action !== 'skipped') revoked++
  }

  const target = 'email' in parsed.data ? parsed.data.email : 'all users'
  try {
    await payload.create({
      collection: 'activity-log',
      data: {
        action: 'update',
        collection: 'wordpress-sso',
        summary: `${session.user.email} revoked WordPress backup codes for ${target} (${revoked} revoked, ${failed.length} failed)`,
        ipAddress: getClientIP(request),
      },
      draft: true,
    })
  } catch {
    // Audit logging must not fail the revocation
  }

  return NextResponse.json({ success: failed.length === 0, revoked, failed })
}

export const POST = withMetrics('/api/wordpress-sso/revoke-backup-codes', handlePOST)
