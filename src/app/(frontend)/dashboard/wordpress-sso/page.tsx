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
import { RevokeBackupCodesCard } from './RevokeBackupCodesCard'
import type { PhpSecurityStatus } from '@/lib/utils/php-security'

const phpBadgeVariant: Record<
  PhpSecurityStatus,
  'success' | 'warning' | 'destructive' | 'outline'
> = {
  patched: 'success',
  vulnerable: 'destructive',
  eol: 'destructive',
  unverified: 'warning',
  unknown: 'outline',
}

interface SsoStatus {
  connection: {
    reachable: boolean
    latencyMs: number | null
    pluginVersion: string | null
    wpVersion: string | null
    phpVersion: string | null
    phpSecurity: PhpSecurityStatus
    ssoUsersCount: number | null
    remainingBackupCodes: number | null
    emergencyAccessEnabled: boolean | null
    telemetryEnabled: boolean | null
    userDeletionEnabled: boolean | null
    softDelete: boolean | null
    error: string | null
  }
  config: {
    wordpressUrl: string | null
    ssoSecretConfigured: boolean
    backupCodeCount: number
  }
  userCount: number
  recentEvents: Array<{
    id: string
    email: string
    method: 'backup_code'
    success: boolean
    ipAddress: string | null
    userAgent: string | null
    failureReason: string | null
    wordpressTimestamp: number | null
    createdAt: string
  }>
}

async function requestStatus(): Promise<SsoStatus> {
  const response = await fetch('/api/wordpress-sso/status')
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`)
  }
  return response.json()
}

export default function WordPressSsoPage() {
  const [status, setStatus] = useState<SsoStatus | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const t = useTranslations('dashboard.wordpressSsoPage')
  const { wordpressSsoEnabled } = usePlatformSettings()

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
    if (wordpressSsoEnabled) void showStatus()
  }, [wordpressSsoEnabled, showStatus])

  if (!wordpressSsoEnabled) {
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
          {[...Array(4)].map((_, i) => (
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

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
        <a href="/dashboard" className="text-sm text-muted-foreground hover:underline">
          ← {t('backToDashboard')}
        </a>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Connection Status */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <span
                className={`inline-block h-3 w-3 rounded-full ${
                  status.connection.reachable ? 'bg-green-500' : 'bg-red-500'
                }`}
              />
              {t('connection.title')}
            </CardTitle>
            <CardDescription>
              {status.connection.reachable
                ? t('connection.reachable')
                : t('connection.unreachable')}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted-foreground">{t('connection.url')}</dt>
                <dd className="font-mono text-xs">{status.config.wordpressUrl || '—'}</dd>
              </div>
              {status.connection.latencyMs !== null && (
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">{t('connection.latency')}</dt>
                  <dd>{status.connection.latencyMs}ms</dd>
                </div>
              )}
              {status.connection.pluginVersion && (
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">{t('connection.pluginVersion')}</dt>
                  <dd>{status.connection.pluginVersion}</dd>
                </div>
              )}
              {status.connection.wpVersion && (
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">{t('connection.wpVersion')}</dt>
                  <dd>{status.connection.wpVersion}</dd>
                </div>
              )}
              {status.connection.phpVersion && (
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-muted-foreground">{t('connection.phpVersion')}</dt>
                  <dd className="flex items-center gap-2">
                    <span>{status.connection.phpVersion}</span>
                    <Badge variant={phpBadgeVariant[status.connection.phpSecurity]}>
                      {t(`connection.phpSecurity.${status.connection.phpSecurity}`)}
                    </Badge>
                  </dd>
                </div>
              )}
              {(status.connection.phpSecurity === 'vulnerable' ||
                status.connection.phpSecurity === 'eol') && (
                <div className="rounded-md border border-destructive/50 bg-destructive/10 p-3 text-xs text-destructive">
                  <p>{t('connection.phpSecurityNotice')}</p>
                  <code className="mt-2 block font-mono">
                    sudo bash setup.sh --php
                  </code>
                </div>
              )}
              {status.connection.error && (
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">{t('connection.errorLabel')}</dt>
                  <dd className="text-destructive">{status.connection.error}</dd>
                </div>
              )}
            </dl>
          </CardContent>
        </Card>

        {/* Configuration */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">{t('config.title')}</CardTitle>
            <CardDescription>{t('config.description')}</CardDescription>
          </CardHeader>
          <CardContent>
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted-foreground">{t('config.ssoSecret')}</dt>
                <dd>
                  <Badge variant={status.config.ssoSecretConfigured ? 'default' : 'destructive'}>
                    {status.config.ssoSecretConfigured
                      ? t('config.configured')
                      : t('config.notConfigured')}
                  </Badge>
                </dd>
              </div>
              {status.connection.softDelete !== null && (
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">{t('config.softDelete')}</dt>
                  <dd>
                    {status.connection.softDelete ? t('config.enabled') : t('config.disabled')}
                  </dd>
                </div>
              )}
              {status.connection.telemetryEnabled !== null && (
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">{t('config.telemetry')}</dt>
                  <dd>
                    {status.connection.telemetryEnabled
                      ? t('config.enabled')
                      : t('config.disabled')}
                  </dd>
                </div>
              )}
              {status.connection.userDeletionEnabled !== null && (
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">{t('config.userDeletion')}</dt>
                  <dd>
                    {status.connection.userDeletionEnabled
                      ? t('config.enabled')
                      : t('config.disabled')}
                  </dd>
                </div>
              )}
              <div className="flex justify-between">
                <dt className="text-muted-foreground">{t('config.backupCodeCount')}</dt>
                <dd>{status.config.backupCodeCount}</dd>
              </div>
            </dl>
          </CardContent>
        </Card>

        {/* User Sync */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">{t('sync.title')}</CardTitle>
            <CardDescription>{t('sync.pushOnly')}</CardDescription>
          </CardHeader>
          <CardContent>
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted-foreground">{t('sync.brandPlatformUsers')}</dt>
                <dd className="font-semibold">{status.userCount}</dd>
              </div>
              {status.connection.ssoUsersCount !== null && (
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">{t('sync.wordpressUsers')}</dt>
                  <dd className="font-semibold">{status.connection.ssoUsersCount}</dd>
                </div>
              )}
              {status.connection.remainingBackupCodes !== null && (
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">{t('sync.remainingBackupCodes')}</dt>
                  <dd className="font-semibold">{status.connection.remainingBackupCodes}</dd>
                </div>
              )}
              {status.connection.emergencyAccessEnabled !== null && (
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">{t('sync.emergencyAccess')}</dt>
                  <dd>
                    <Badge
                      variant={status.connection.emergencyAccessEnabled ? 'default' : 'secondary'}
                    >
                      {status.connection.emergencyAccessEnabled
                        ? t('config.enabled')
                        : t('config.disabled')}
                    </Badge>
                  </dd>
                </div>
              )}
            </dl>
          </CardContent>
        </Card>
      </div>

      <RevokeBackupCodesCard onRevoked={fetchStatus} />

      {/* Audit Log */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">{t('audit.title')}</CardTitle>
          <CardDescription>{t('audit.description')}</CardDescription>
        </CardHeader>
        <CardContent>
          {status.recentEvents.length === 0 ? (
            <p className="py-4 text-center text-sm text-muted-foreground">{t('audit.noEvents')}</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('audit.email')}</TableHead>
                  <TableHead>{t('audit.method')}</TableHead>
                  <TableHead>{t('audit.result')}</TableHead>
                  <TableHead>{t('audit.ip')}</TableHead>
                  <TableHead>{t('audit.timestamp')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {status.recentEvents.map((event) => (
                  <TableRow key={event.id}>
                    <TableCell className="font-mono text-xs">{event.email}</TableCell>
                    <TableCell>
                      <Badge variant="outline">{t('audit.backupCode')}</Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant={event.success ? 'default' : 'destructive'}>
                        {event.success ? t('audit.success') : t('audit.failure')}
                      </Badge>
                      {event.failureReason && (
                        <span className="ml-2 text-xs text-muted-foreground">
                          {event.failureReason}
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="font-mono text-xs">{event.ipAddress || '—'}</TableCell>
                    <TableCell className="text-xs">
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
