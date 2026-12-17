'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

export function RevokeBackupCodesCard({ onRevoked }: { onRevoked: () => void }) {
  const t = useTranslations('dashboard.wordpressSsoPage.revoke')
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  async function revoke(body: { email: string } | { all: true }) {
    const target = 'all' in body ? t('allUsers') : body.email
    if (!window.confirm(t('confirm', { target }))) return

    setBusy(true)
    setMessage(null)
    try {
      const res = await fetch('/api/wordpress-sso/revoke-backup-codes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || data.success === false) {
        setMessage(t('failed', { count: data.failed?.length ?? 0 }))
      } else {
        setMessage(t('success', { count: data.revoked }))
        setEmail('')
        onRevoked()
      }
    } catch {
      setMessage(t('failed', { count: 0 }))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">{t('title')}</CardTitle>
        <CardDescription>{t('description')}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex flex-wrap gap-2">
          <Input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={t('emailPlaceholder')}
            className="max-w-xs"
          />
          <Button variant="outline" disabled={busy || !email} onClick={() => revoke({ email })}>
            {t('revokeUser')}
          </Button>
          <Button variant="destructive" disabled={busy} onClick={() => revoke({ all: true })}>
            {t('revokeAll')}
          </Button>
        </div>
        {message && <p className="text-sm text-muted-foreground">{message}</p>}
      </CardContent>
    </Card>
  )
}
