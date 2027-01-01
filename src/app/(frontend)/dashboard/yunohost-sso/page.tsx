'use client'

import { useState, useEffect, useCallback } from 'react'
import { useTranslations } from 'next-intl'
import { usePlatformSettings } from '@/components/PlatformSettingsProvider'
import { IconAlertCircle } from '@tabler/icons-react'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'

interface YunohostStatus {
  config: {
    discoveryUrlConfigured: boolean
    clientIdConfigured: boolean
    clientSecretConfigured: boolean
  }
  activePendingSessionsCount: number
  recentEvents: Array<{
    id: string
    email: string
    method: string
    success: boolean
    stage: string | null
    ipAddress: string | null
    userAgent: string | null
    createdAt: string
  }>
}

async function requestStatus(): Promise<YunohostStatus> {
  const response = await fetch('/api/yunohost-sso/status')
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`)
  }
  return response.json()
}

export default function YunohostSsoPage() {
  const [status, setStatus] = useState<YunohostStatus | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const t = useTranslations('dashboard.yunohostSsoPage')
  const { yunohostSsoEnabled } = usePlatformSettings()

  const showStatus = useCallback(
    () =>
      requestStatus()
        .then(setStatus)
        .catch((err) => setError(err instanceof Error ? err.message : 'Unknown error'))
        .finally(() => setLoading(false)),
    [],
  )

  function fetchStatus() {
    setLoading(true)
    setError(null)
    void showStatus()
  }

  useEffect(() => {
    if (yunohostSsoEnabled) void showStatus()
  }, [yunohostSsoEnabled, showStatus])

  if (!yunohostSsoEnabled) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center p-4">
        <div className="mx-auto max-w-md text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-muted">
            <IconAlertCircle className="h-7 w-7 text-muted-foreground" />
          </div>
          <h2 className="mb-2 text-xl font-semibold">{t('featureDisabledTitle')}</h2>
          <p className="text-sm text-muted-foreground">{t('featureDisabledDescription')}</p>
        </div>
      </div>
    )
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-2">
          <a href="/dashboard" className="text-sm text-muted-foreground hover:underline">
            ← {t('backToDashboard')}
          </a>
        </div>
        <div className="grid gap-6 md:grid-cols-2">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="h-40 animate-pulse rounded-lg border bg-muted" />
          ))}
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-2">
          <a href="/dashboard" className="text-sm text-muted-foreground hover:underline">
            ← {t('backToDashboard')}
          </a>
        </div>
        <Card>
          <CardContent className="flex flex-col items-center gap-4 py-8">
            <p className="text-destructive">
              {t('fetchError')}: {error}
            </p>
            <Button onClick={fetchStatus} variant="outline">
              {t('retry')}
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  if (!status) return null

  const allConfigured =
    status.config.discoveryUrlConfigured &&
    status.config.clientIdConfigured &&
    status.config.clientSecretConfigured

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
        <a href="/dashboard" className="text-sm text-muted-foreground hover:underline">
          ← {t('backToDashboard')}
        </a>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {/* OIDC Configuration Status */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <span
                className={`inline-block h-3 w-3 rounded-full ${allConfigured ? 'bg-green-500' : 'bg-yellow-500'}`}
              />
              {t('config.title')}
            </CardTitle>
            <CardDescription>{t('config.description')}</CardDescription>
          </CardHeader>
          <CardContent>
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted-foreground">{t('config.discoveryUrl')}</dt>
                <dd>
                  <Badge variant={status.config.discoveryUrlConfigured ? 'default' : 'destructive'}>
                    {status.config.discoveryUrlConfigured
                      ? t('config.configured')
                      : t('config.notConfigured')}
                  </Badge>
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted-foreground">{t('config.clientId')}</dt>
                <dd>
                  <Badge variant={status.config.clientIdConfigured ? 'default' : 'destructive'}>
                    {status.config.clientIdConfigured
                      ? t('config.configured')
                      : t('config.notConfigured')}
                  </Badge>
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted-foreground">{t('config.clientSecret')}</dt>
                <dd>
                  <Badge variant={status.config.clientSecretConfigured ? 'default' : 'destructive'}>
                    {status.config.clientSecretConfigured
                      ? t('config.configured')
                      : t('config.notConfigured')}
                  </Badge>
                </dd>
              </div>
            </dl>
          </CardContent>
        </Card>

        {/* Active Pending Sessions */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">{t('activeSessions.title')}</CardTitle>
            <CardDescription>{t('activeSessions.description')}</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-4xl font-bold">{status.activePendingSessionsCount}</p>
            <p className="mt-1 text-sm text-muted-foreground">{t('activeSessions.hint')}</p>
          </CardContent>
        </Card>
      </div>

      {/* Recent Audit Log */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">{t('audit.title')}</CardTitle>
          <CardDescription>{t('audit.description')}</CardDescription>
        </CardHeader>
        <CardContent>
          {status.recentEvents.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t('audit.empty')}</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('audit.email')}</TableHead>
                  <TableHead>{t('audit.stage')}</TableHead>
                  <TableHead>{t('audit.result')}</TableHead>
                  <TableHead>{t('audit.ip')}</TableHead>
                  <TableHead>{t('audit.time')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {status.recentEvents.map((event) => (
                  <TableRow key={event.id}>
                    <TableCell className="font-mono text-xs">{event.email}</TableCell>
                    <TableCell>
                      <Badge variant="outline">
                        {t(`stages.${event.stage ?? 'unknown'}`, { fallback: event.stage ?? '—' })}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant={event.success ? 'default' : 'destructive'}>
                        {event.success ? t('audit.success') : t('audit.failure')}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-mono text-xs">{event.ipAddress ?? '—'}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {new Date(event.createdAt).toLocaleString()}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
