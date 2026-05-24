'use server'

import { auth } from '@/lib/auth'
import { cookies, headers } from 'next/headers'
import { redirect } from 'next/navigation'

type CookieOpts = {
  maxAge?: number
  domain?: string
  path?: string
  httpOnly?: boolean
  secure?: boolean
  sameSite?: 'lax' | 'strict' | 'none'
  expires?: Date
}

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

  // Forward Set-Cookie headers from better-auth to the browser.
  // The OAuth2 state and PKCE cookies must reach the browser so that
  // better-auth can validate them on the callback and avoid state_mismatch.
  const cookieStore = await cookies()
  for (const raw of res.headers.getSetCookie()) {
    const parts = raw.split(';').map((p) => p.trim())
    const eqIdx = parts[0].indexOf('=')
    const name = parts[0].slice(0, eqIdx)
    const value = parts[0].slice(eqIdx + 1)
    const opts: CookieOpts = {}
    for (const d of parts.slice(1)) {
      const dEq = d.indexOf('=')
      const k = (dEq === -1 ? d : d.slice(0, dEq)).toLowerCase()
      const v = dEq === -1 ? '' : d.slice(dEq + 1)
      if (k === 'max-age') opts.maxAge = parseInt(v)
      else if (k === 'domain') opts.domain = v
      else if (k === 'path') opts.path = v
      else if (k === 'httponly') opts.httpOnly = true
      else if (k === 'secure') opts.secure = true
      else if (k === 'samesite') opts.sameSite = v.toLowerCase() as CookieOpts['sameSite']
      else if (k === 'expires') opts.expires = new Date(v)
    }
    cookieStore.set(name, value, opts)
  }

  // Redirect to the authorization URL.
  // better-auth v1 returns HTTP 200 with { url, redirect: true } instead of a 302.
  const location = res.headers.get('Location')
  if (location) redirect(location)

  if (res.ok) {
    const body = (await res.json()) as { url?: string; redirect?: boolean }
    if (body.redirect && body.url) redirect(body.url)
  }

  throw new Error('Failed to initiate YunoHost SSO: no redirect URL returned')
}
