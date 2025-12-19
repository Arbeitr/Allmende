'use client'

import { useState, useEffect, useCallback } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { IconMail, IconLock, IconLoader2, IconBrandWordpress, IconRefresh } from '@tabler/icons-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { signIn, useSession } from '@/lib/auth-client'

type RedirectState = 'checking' | 'redirecting' | 'error' | 'none'

export default function LoginPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const redirect = searchParams.get('redirect') || '/'
  const isWordPressRedirect = redirect === 'wordpress'

  const { data: session, isPending: isSessionLoading } = useSession()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [wordpressRedirectState, setWordpressRedirectState] = useState<RedirectState>(
    isWordPressRedirect ? 'checking' : 'none'
  )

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
        setWordpressRedirectState('error')
        setError('Authentifizierungstoken konnte nicht erstellt werden. Bitte versuchen Sie es erneut.')
        return false
      }
    } catch {
      setWordpressRedirectState('error')
      setError('Verbindung zum Authentifizierungsdienst fehlgeschlagen. Bitte versuchen Sie es erneut.')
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
        setError(authError.message || 'Ungültige Anmeldedaten')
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
      setError('Ein Fehler ist aufgetreten. Bitte versuchen Sie es erneut.')
    } finally {
      setLoading(false)
    }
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
            <h2 className="mb-2 text-xl font-semibold">
              {wordpressRedirectState === 'checking' 
                ? 'Authentifizierung wird geprüft...' 
                : 'Sie werden zu WordPress weitergeleitet...'}
            </h2>
            <p className="text-center text-sm text-muted-foreground">
              Bitte warten Sie, während wir Sie sicher anmelden.
            </p>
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
            <h2 className="mb-2 text-xl font-semibold">Weiterleitung fehlgeschlagen</h2>
            <p className="mb-6 text-center text-sm text-muted-foreground">
              {error || 'Bei der Weiterleitung zu WordPress ist ein Fehler aufgetreten.'}
            </p>
            <div className="flex gap-3">
              <Button onClick={() => handleWordPressRedirect()} variant="default">
                <IconRefresh className="mr-2 h-4 w-4" />
                Erneut versuchen
              </Button>
              <Button 
                onClick={() => {
                  setWordpressRedirectState('none')
                  setError('')
                }} 
                variant="outline"
              >
                Manuell anmelden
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
          <CardTitle className="text-2xl">Willkommen zurück</CardTitle>
          <CardDescription>
            {isWordPressRedirect 
              ? 'Melden Sie sich an, um zu WordPress weiterzugehen'
              : 'Melden Sie sich an, um fortzufahren'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">
                {error}
              </div>
            )}

            <div className="space-y-2">
              <label htmlFor="email" className="text-sm font-medium">
                E-Mail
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
                Passwort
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
              {isWordPressRedirect ? 'Anmelden & zu WordPress weiter' : 'Anmelden'}
            </Button>
          </form>

          <div className="mt-6 text-center text-sm text-muted-foreground">
            Noch kein Konto?{' '}
            <Link href="/register" className="text-primary hover:underline">
              Jetzt registrieren
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
