'use server'

import { auth } from '@/lib/auth'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'

/**
 * Server Action: Initiate YunoHost SSO login
 *
 * Security note: The callbackURL is hardcoded server-side to prevent open
 * redirect attacks. better-auth does NOT validate callbackURL against an
 * allowed list, so we must never let the client control this value.
 */
export async function initiateYunohostSSO(): Promise<void> {
  const reqHeaders = await headers()

  const res = await auth.api.signInWithOAuth2({
    body: {
      providerId: 'yunohost',
      callbackURL: '/api/auth/yunohost/finalize',
    },
    asResponse: true,
    headers: reqHeaders,
  })

  const location = res.headers.get('Location')
  if (location) {
    redirect(location)
  }

  // better-auth v1 returns HTTP 200 with { url, redirect: true } instead of a 302
  if (res.ok) {
    const body = (await res.json()) as { url?: string; redirect?: boolean }
    if (body.redirect && body.url) {
      redirect(body.url)
    }
  }

  throw new Error('Failed to initiate YunoHost SSO: no redirect URL returned')
}
