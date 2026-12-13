'use client'

import { useState, useEffect } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { IconMail, IconLock, IconUser, IconLoader2 } from '@tabler/icons-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { signUp } from '@/lib/auth-client'

interface InviteData {
  email: string
  role: string
  brand?: number | null
}

export default function RegisterPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const token = searchParams.get('token')

  const [inviteData, setInviteData] = useState<InviteData | null>(null)
  const [tokenError, setTokenError] = useState<string | null>(null)
  const [tokenLoading, setTokenLoading] = useState(!!token)

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!token) return
    setTokenLoading(true)
    fetch(`/api/invitations/validate?token=${encodeURIComponent(token)}`)
      .then((r) => r.json())
      .then((data) => {
        if (data.error) {
          setTokenError(data.error)
        } else {
          setInviteData(data)
          setEmail(data.email)
        }
      })
      .catch(() => setTokenError('Einladung konnte nicht geladen werden.'))
      .finally(() => setTokenLoading(false))
  }, [token])

  // No token — invitation-only message
  if (!token) {
    return (
      <div className="container flex min-h-[80vh] items-center justify-center">
        <Card className="w-full max-w-md text-center">
          <CardHeader>
            <CardTitle as="h1" className="text-2xl">
              Registrierung per Einladung
            </CardTitle>
            <CardDescription>
              Um ein Konto zu erstellen, benötigen Sie eine Einladung eines Administrators.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              Wenn Sie eine Einladung erhalten haben, folgen Sie bitte dem Link in der E-Mail.
            </p>
            <div className="mt-4">
              <Link href="/login" className="text-sm text-primary hover:underline">
                Zur Anmeldung
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  // Token present but loading
  if (tokenLoading) {
    return (
      <div className="container flex min-h-[80vh] items-center justify-center">
        <IconLoader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  // Token invalid or expired
  if (tokenError) {
    return (
      <div className="container flex min-h-[80vh] items-center justify-center">
        <Card className="w-full max-w-md text-center">
          <CardHeader>
            <CardTitle as="h1" className="text-2xl">
              Einladung ungültig
            </CardTitle>
            <CardDescription>
              Diese Einladung ist ungültig oder abgelaufen. Bitte fordern Sie eine neue an.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link href="/login" className="text-sm text-primary hover:underline">
              Zur Anmeldung
            </Link>
          </CardContent>
        </Card>
      </div>
    )
  }

  function validatePassword(pw: string): string | null {
    if (pw.length < 12) return 'Passwort muss mindestens 12 Zeichen haben'
    if (!/[A-Z]/.test(pw)) return 'Passwort muss mindestens einen Großbuchstaben enthalten'
    if (!/[a-z]/.test(pw)) return 'Passwort muss mindestens einen Kleinbuchstaben enthalten'
    if (!/\d/.test(pw)) return 'Passwort muss mindestens eine Zahl enthalten'
    return null
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')

    if (password !== confirmPassword) {
      setError('Passwörter stimmen nicht überein')
      setLoading(false)
      return
    }

    const pwError = validatePassword(password)
    if (pwError) {
      setError(pwError)
      setLoading(false)
      return
    }

    try {
      const { data, error: authError } = await signUp.email({
        email,
        password,
        name,
        invitationToken: token,
      } as Parameters<typeof signUp.email>[0])

      if (authError) {
        setError(authError.message || 'Registrierung fehlgeschlagen')
        return
      }

      if (data) {
        // Accept the invitation: set role, verify email, assign brand
        const acceptResponse = await fetch('/api/invitations/accept', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token, email }),
        })

        if (!acceptResponse.ok) {
          const body = await acceptResponse.json().catch(() => ({}))
          setError(
            body.error ||
              'Einladung konnte nicht angenommen werden. Bitte versuchen Sie es erneut.',
          )
          return
        }

        router.push('/login?registered=1')
        router.refresh()
      }
    } catch (err) {
      setError('Ein Fehler ist aufgetreten. Bitte versuchen Sie es erneut.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="container flex min-h-[80vh] items-center justify-center">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <CardTitle as="h1" className="text-2xl">
            Konto erstellen
          </CardTitle>
          <CardDescription>Sie wurden eingeladen, Brand Platform beizutreten.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">
                {error}
              </div>
            )}

            <div className="space-y-2">
              <label htmlFor="name" className="text-sm font-medium">
                Vollständiger Name
              </label>
              <div className="relative">
                <IconUser className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="name"
                  type="text"
                  placeholder="Max Mustermann"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="pl-10"
                  required
                />
              </div>
            </div>

            <div className="space-y-2">
              <label htmlFor="email" className="text-sm font-medium">
                E-Mail
              </label>
              <div className="relative">
                <IconMail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => !inviteData && setEmail(e.target.value)}
                  className={`pl-10 ${inviteData ? 'cursor-not-allowed bg-muted' : ''}`}
                  readOnly={!!inviteData}
                  required
                />
              </div>
              {inviteData && (
                <p className="text-xs text-muted-foreground">
                  E-Mail-Adresse aus der Einladung (nicht änderbar)
                </p>
              )}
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
                  placeholder="••••••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="pl-10"
                  required
                  minLength={12}
                />
              </div>
              <p className="text-xs text-muted-foreground">
                Mindestens 12 Zeichen, Groß- und Kleinbuchstaben sowie eine Zahl
              </p>
            </div>

            <div className="space-y-2">
              <label htmlFor="confirmPassword" className="text-sm font-medium">
                Passwort bestätigen
              </label>
              <div className="relative">
                <IconLock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="confirmPassword"
                  type="password"
                  placeholder="••••••••••••"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="pl-10"
                  required
                />
              </div>
            </div>

            <Button type="submit" className="w-full" disabled={loading}>
              {loading && <IconLoader2 className="mr-2 h-4 w-4 animate-spin" />}
              Konto erstellen
            </Button>
          </form>

          <div className="mt-6 text-center text-sm text-muted-foreground">
            Bereits ein Konto?{' '}
            <Link href="/login" className="text-primary hover:underline">
              Anmelden
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
