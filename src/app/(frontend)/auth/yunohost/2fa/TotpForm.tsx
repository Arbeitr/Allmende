'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { IconLoader2, IconShieldLock } from '@tabler/icons-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

export default function TotpForm() {
  const router = useRouter()
  const t = useTranslations('yunohostTwoFactor')
  const [code, setCode] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [secondsLeft, setSecondsLeft] = useState(300)

  // 5-minute countdown — mirrors the pending session TTL
  useEffect(() => {
    const interval = setInterval(() => {
      setSecondsLeft((s) => {
        if (s <= 1) {
          clearInterval(interval)
          router.push('/login?yunohost_error=session_expired')
          return 0
        }
        return s - 1
      })
    }, 1000)
    return () => clearInterval(interval)
  }, [router])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')

    try {
      const res = await fetch('/api/auth/yunohost/complete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code }),
        credentials: 'include',
      })

      if (res.status === 429) {
        setError('rateLimited')
        return
      }

      if (!res.ok) {
        const body = await res.json().catch(() => ({}))
        const msg = body?.error?.toLowerCase?.() ?? ''
        if (msg.includes('already used')) {
          setError('codeAlreadyUsed')
        } else if (msg.includes('not found') || msg.includes('expired')) {
          setError('sessionExpired')
        } else {
          setError('invalidCode')
        }
        return
      }

      const { redirect } = await res.json()
      router.push(redirect ?? '/dashboard')
      router.refresh()
    } catch {
      setError('generic')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="container flex min-h-[80vh] items-center justify-center">
      <Card className="w-full max-w-md">
        <CardHeader className="space-y-1">
          <CardTitle as="h1" className="flex items-center gap-2 text-2xl">
            <IconShieldLock className="h-6 w-6" />
            {t('title')}
          </CardTitle>
          <CardDescription>{t('description')}</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">
                {t(`errors.${error}`)}
              </div>
            )}

            <div className="space-y-2">
              <label htmlFor="code" className="text-sm font-medium">
                {t('codeLabel')}
              </label>
              <div className="relative">
                <IconShieldLock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="code"
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={6}
                  placeholder="000000"
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                  className="pl-10 text-center text-lg tracking-widest"
                  autoFocus
                  required
                />
              </div>
              <p className="text-xs text-muted-foreground">{t('codeHint')}</p>
              <p className="text-xs tabular-nums text-muted-foreground">
                {t('sessionExpires', {
                  time: `${String(Math.floor(secondsLeft / 60)).padStart(2, '0')}:${String(secondsLeft % 60).padStart(2, '0')}`,
                })}
              </p>
            </div>

            <Button type="submit" className="w-full" disabled={loading || code.length !== 6}>
              {loading && <IconLoader2 className="mr-2 h-4 w-4 animate-spin" />}
              {t('verify')}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
