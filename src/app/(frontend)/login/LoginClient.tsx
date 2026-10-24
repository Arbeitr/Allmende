'use client'

import { useState, useEffect, useCallback } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import {
  IconMail,
  IconLock,
  IconLoader2,
  IconBrandWordpress,
  IconRefresh,
  IconShieldLock,
  IconLogin,
} from '@tabler/icons-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { signIn, useSession, twoFactor, authClient } from '@/lib/auth-client'
import { setInvitationCookie } from '@/lib/actions/set-invitation-cookie'
import { getSafeRedirect } from '@/lib/utils/safe-redirect'

type RedirectState = 'checking' | 'redirecting' | 'error' | 'none'

interface LoginClientProps {
  yunohostSsoEnabled?: boolean
}

export default function LoginPage({ yunohostSsoEnabled = false }: LoginClientProps) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const redirect = getSafeRedirect(searchParams.get('redirect'))
  const isWordPressRedirect = redirect === 'wordpress'

  const { data: session, isPending: isSessionLoading } = useSession()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [wordpressRedirectState, setWordpressRedirectState] = useState<RedirectState>(
    isWordPressRedirect ? 'checking' : 'none',
  )
  const [twoFactorRequired, setTwoFactorRequired] = useState(false)
  const [totpCode, setTotpCode] = useState('')
  const [isAutoRedirecting, setIsAutoRedirecting] = useState(false)
  const t = useTranslations('loginPage')

  // Check for YunoHost SSO error in URL query
  const yunohostError = searchParams.get('yunohost_error')
  // Use .has() so trailing slashes appended by YunoHost redirect app (?auto_yunohost=1/)
  // don't break the strict === '1' check.
  const autoYunohost = searchParams.has('auto_yunohost')
  // Check for invitation token in URL (for YunoHost invitations)
  const invitationToken = searchParams.get('invitation')

  // Function to handle WordPress token generation and redirect
  const handleWordPressRedirect = useCallback(async () => {
    setWordpressRedirectState('redirecting')
    try {
      const tokenRes = await fetch('/api/auth/wordpress-token', {
        method: 'POST',
        credentials: 'include',
      })
      if (tokenRes.ok) {
        const { redirectUrl } = await tokenRes.json()
        window.location.href = redirectUrl
        return true
      } else {
        const errorData = await tokenRes.json().catch(() => null)
        setWordpressRedirectState('error')
        if (errorData?.requiresTwoFactor) {
          setError('twoFactorRequired')
        } else {
          setError('tokenFailed')
        }
        return false
      }
    } catch {
      setWordpressRedirectState('error')
      setError('connectionFailed')
      return false
    }
  }, [])

  // Auto-redirect for WordPress SSO if already authenticated
  useEffect(() => {
    if (!isWordPressRedirect || isSessionLoading) return

    if (session?.user) {
      // User is already logged in, auto-redirect to WordPress
      handleWordPressRedirect()
    } else {
      // No session, show login form
      setWordpressRedirectState('none')
    }
  }, [session, isSessionLoading, isWordPressRedirect, handleWordPressRedirect])

  // Auto-trigger YunoHost SSO when ?auto_yunohost=1 (e.g. clicked from YunoHost app portal)
  // Also handles ?invitation=TOKEN for YunoHost invitations
  useEffect(() => {
    if (!autoYunohost || isSessionLoading) return

    if (session?.user) {
      // Already logged in — skip SSO and go to the destination
      router.push(redirect)
      return
    }

    if (!yunohostSsoEnabled || yunohostError) {
      // Feature disabled or error on return — fall through to normal login form
      return
    }

    // Handle invitation cookie if present
    if (invitationToken) {
      ;(async () => {
        try {
          const result = await setInvitationCookie(invitationToken)
          if (!result.success) {
            setError(`invitationError: ${result.error}`)
            return
          }
          // Cookie set successfully, proceed with OIDC
          setIsAutoRedirecting(true)
          authClient.signIn.oauth2({
            providerId: 'yunohost',
            callbackURL: `${window.location.origin}/api/auth/yunohost/finalize`,
            errorCallbackURL: '/login?yunohost_error=sso_failed',
          })
        } catch (err) {
          setError('invitationError: Unknown error')
        }
      })()
    } else {
      // No invitation, normal OIDC flow
      setIsAutoRedirecting(true)
      authClient.signIn.oauth2({
        providerId: 'yunohost',
        callbackURL: `${window.location.origin}/api/auth/yunohost/finalize`,
        errorCallbackURL: '/login?yunohost_error=sso_failed',
      })
    }
  }, [
    autoYunohost,
    yunohostSsoEnabled,
    isSessionLoading,
    session,
    yunohostError,
    redirect,
    router,
    invitationToken,
  ])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')

    try {
      // Use better-auth signIn instead of Payload API
      const { data, error: authError } = await signIn.email({
        email,
        password,
      })

      if (authError) {
        // Map better-auth error messages to translation keys
        if (authError.message?.includes('banned')) {
          setError('banned')
        } else {
          setError('invalidCredentials')
        }
        return
      }

      // Check if 2FA is required
      if ((data as Record<string, unknown>)?.twoFactorRedirect) {
        setTwoFactorRequired(true)
        return
      }

      if (data) {
        // Handle WordPress SSO redirect
        if (isWordPressRedirect) {
          await handleWordPressRedirect()
          return
        }

        // Normal redirect
        router.push(redirect)
        router.refresh()
      }
    } catch {
      setError('generic')
    } finally {
      setLoading(false)
    }
  }

  // Handle 2FA verification
  const handleTwoFactorVerify = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')

    try {
      const { data, error: verifyError } = await twoFactor.verifyTotp({
        code: totpCode,
      })

      if (verifyError) {
        setError('invalidTotpCode')
        return
      }

      if (data) {
        // Handle WordPress SSO redirect
        if (isWordPressRedirect) {
          await handleWordPressRedirect()
          return
        }

        // Normal redirect
        router.push(redirect)
        router.refresh()
      }
    } catch {
      setError('generic')
    } finally {
      setLoading(false)
    }
  }

  // Show spinner while auto-triggering YunoHost SSO
  if (isAutoRedirecting) {
    return (
      <div className="container flex min-h-[80vh] items-center justify-center">
        <Card className="w-full max-w-md">
          <CardContent className="flex flex-col items-center justify-center py-12">
            <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-primary/10">
              <IconLogin className="h-8 w-8 text-primary" />
            </div>
            <IconLoader2 className="mb-4 h-8 w-8 animate-spin text-primary" />
            <h1 className="mb-2 text-xl font-semibold">{t('yunohostConnecting')}</h1>
            <p className="text-center text-sm text-muted-foreground">{t('pleaseWait')}</p>
          </CardContent>
        </Card>
      </div>
    )
  }

  // Show redirecting state for WordPress SSO
  if (wordpressRedirectState === 'checking' || wordpressRedirectState === 'redirecting') {
    return (
      <div className="container flex min-h-[80vh] items-center justify-center">
        <Card className="w-full max-w-md">
          <CardContent className="flex flex-col items-center justify-center py-12">
            <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-primary/10">
              <IconBrandWordpress className="h-8 w-8 text-primary" />
            </div>
            <IconLoader2 className="mb-4 h-8 w-8 animate-spin text-primary" />
            <h1 className="mb-2 text-xl font-semibold">
              {wordpressRedirectState === 'checking'
                ? t('checkingAuth')
                : t('redirectingToWordpress')}
            </h1>
            <p className="text-center text-sm text-muted-foreground">{t('pleaseWait')}</p>
          </CardContent>
        </Card>
      </div>
    )
  }

  // Show error state with retry for WordPress SSO
  if (wordpressRedirectState === 'error') {
    return (
      <div className="container flex min-h-[80vh] items-center justify-center">
        <Card className="w-full max-w-md">
          <CardContent className="flex flex-col items-center justify-center py-12">
            <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-destructive/10">
              <IconBrandWordpress className="h-8 w-8 text-destructive" />
            </div>
            <h1 className="mb-2 text-xl font-semibold">{t('redirectFailed')}</h1>
            <p className="mb-6 text-center text-sm text-muted-foreground">
              {error ? t(`errors.${error}`) : t('redirectError')}
            </p>
            <div className="flex gap-3">
              {error === 'twoFactorRequired' ? (
                <Button onClick={() => router.push('/settings/two-factor')} variant="default">
                  <IconShieldLock className="mr-2 h-4 w-4" />
                  {t('twoFactor.setup')}
                </Button>
              ) : (
                <Button onClick={() => handleWordPressRedirect()} variant="default">
                  <IconRefresh className="mr-2 h-4 w-4" />
                  {t('retry')}
                </Button>
              )}
              <Button
                onClick={() => {
                  setWordpressRedirectState('none')
                  setError('')
                }}
                variant="outline"
              >
                {t('manualLogin')}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="container flex min-h-[80vh] items-center justify-center">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          {twoFactorRequired ? (
            <>
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
                <IconShieldLock className="h-6 w-6 text-primary" />
              </div>
              <CardTitle as="h1" className="text-2xl">
                {t('twoFactor.title')}
              </CardTitle>
              <CardDescription>{t('twoFactor.description')}</CardDescription>
            </>
          ) : (
            <>
              <CardTitle as="h1" className="text-2xl">
                {t('title')}
              </CardTitle>
              <CardDescription>
                {isWordPressRedirect ? t('descriptionWordpress') : t('description')}
              </CardDescription>
            </>
          )}
        </CardHeader>
        <CardContent className="pb-8">
          {twoFactorRequired ? (
            <form onSubmit={handleTwoFactorVerify} className="space-y-4">
              {error && (
                <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">
                  {t(`errors.${error}`)}
                </div>
              )}

              <div className="space-y-2">
                <label htmlFor="totpCode" className="text-sm font-medium">
                  {t('twoFactor.codeLabel')}
                </label>
                <div className="relative">
                  <IconShieldLock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="totpCode"
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={6}
                    placeholder="000000"
                    value={totpCode}
                    onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, ''))}
                    className="pl-10 text-center text-lg tracking-widest"
                    autoFocus
                    required
                  />
                </div>
                <p className="text-xs text-muted-foreground">{t('twoFactor.codeHint')}</p>
              </div>

              <Button type="submit" className="w-full" disabled={loading || totpCode.length !== 6}>
                {loading && <IconLoader2 className="mr-2 h-4 w-4 animate-spin" />}
                {t('twoFactor.verify')}
              </Button>

              <Button
                type="button"
                variant="ghost"
                className="w-full"
                onClick={() => {
                  setTwoFactorRequired(false)
                  setTotpCode('')
                  setError('')
                }}
              >
                {t('twoFactor.backToLogin')}
              </Button>
            </form>
          ) : (
            <>
              <form onSubmit={handleSubmit} className="space-y-4">
                {yunohostError && (
                  <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">
                    {t(`errors.yunohost_${yunohostError}`, {
                      fallback: t('errors.yunohostGeneric'),
                    })}
                  </div>
                )}
                {error && (
                  <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">
                    {t(`errors.${error}`)}
                  </div>
                )}

                <div className="space-y-2">
                  <label htmlFor="email" className="text-sm font-medium">
                    {t('email')}
                  </label>
                  <div className="relative">
                    <IconMail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="email"
                      type="email"
                      placeholder="you@example.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="pl-10"
                      required
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label htmlFor="password" className="text-sm font-medium">
                    {t('password')}
                  </label>
                  <div className="relative">
                    <IconLock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="password"
                      type="password"
                      placeholder="••••••••"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="pl-10"
                      required
                    />
                  </div>
                </div>

                <Button type="submit" className="w-full" disabled={loading}>
                  {loading && <IconLoader2 className="mr-2 h-4 w-4 animate-spin" />}
                  {isWordPressRedirect ? t('submitWordpress') : t('submit')}
                </Button>
              </form>

              {yunohostSsoEnabled && (
                <div className="mt-4">
                  <div className="relative">
                    <div className="absolute inset-0 flex items-center">
                      <span className="w-full border-t" />
                    </div>
                    <div className="relative flex justify-center text-xs uppercase">
                      <span className="bg-background px-2 text-muted-foreground">
                        {t('orContinueWith')}
                      </span>
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full mt-4"
                    onClick={() =>
                      authClient.signIn.oauth2({
                        providerId: 'yunohost',
                        callbackURL: `${window.location.origin}/api/auth/yunohost/finalize`,
                        errorCallbackURL: '/login?yunohost_error=sso_failed',
                      })
                    }
                  >
                    <IconLogin className="mr-2 h-4 w-4" />
                    {t('yunohostSso')}
                  </Button>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
