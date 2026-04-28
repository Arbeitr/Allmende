'use client'

import { useState, useEffect } from 'react'
import { useTranslations, useFormatter } from 'next-intl'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'

interface Invitation {
  id: number
  email: string
  role: string
  status: 'pending' | 'accepted' | 'revoked' | 'expired'
  expiresAt: string
  createdAt: string
  brand?: { id: number; name: string } | null
  invitedBy?: { id: number; name?: string; email: string } | null
}

export default function InvitationsPage() {
  const [invitations, setInvitations] = useState<Invitation[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const t = useTranslations('dashboard.invitationsPage')
  const tc = useTranslations('common')

  useEffect(() => {
    fetchInvitations()
  }, [])

  async function fetchInvitations() {
    try {
      setLoading(true)
      const res = await fetch('/api/invitations')
      if (!res.ok) throw new Error('Failed')
      const data = await res.json()
      setInvitations(data.docs || [])
    } catch {
      setError(t('fetchError'))
    } finally {
      setLoading(false)
    }
  }

  async function handleResend(id: number) {
    try {
      const res = await fetch(`/api/invitations/${id}/resend`, { method: 'POST' })
      if (!res.ok) throw new Error('Failed')
      alert(t('resendSuccess'))
      fetchInvitations()
    } catch {
      alert(t('resendError'))
    }
  }

  async function handleRevoke(id: number) {
    try {
      const res = await fetch(`/api/invitations/${id}/revoke`, { method: 'POST' })
      if (!res.ok) throw new Error('Failed')
      alert(t('revokeSuccess'))
      fetchInvitations()
    } catch {
      alert(t('revokeError'))
    }
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-2">
          <a href="/dashboard" className="text-sm text-muted-foreground hover:underline">
            ← {t('backToDashboard')}
          </a>
        </div>
        <div className="flex items-center justify-center py-12">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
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
        <div className="rounded-lg border border-destructive bg-destructive/10 p-4">
          <p className="text-destructive">{error}</p>
          <Button onClick={fetchInvitations} variant="outline" className="mt-2">
            {tc('retry')}
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
        <a href="/dashboard" className="text-sm text-muted-foreground hover:underline">
          ← {t('backToDashboard')}
        </a>
      </div>
      <div>
        <h2 className="text-2xl font-bold">{t('title')}</h2>
        <p className="text-muted-foreground">{t('description')}</p>
      </div>

      {invitations.length === 0 ? (
        <p className="py-8 text-center text-muted-foreground">{t('noInvitations')}</p>
      ) : (
        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('email')}</TableHead>
                <TableHead>{t('role')}</TableHead>
                <TableHead>{t('brand')}</TableHead>
                <TableHead>{t('invitedBy')}</TableHead>
                <TableHead>{t('expires')}</TableHead>
                <TableHead>{t('status')}</TableHead>
                <TableHead className="text-right">{t('actions')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {invitations.map((inv) => (
                <InvitationRow
                  key={inv.id}
                  invitation={inv}
                  onResend={handleResend}
                  onRevoke={handleRevoke}
                />
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  )
}

function InvitationRow({
  invitation,
  onResend,
  onRevoke,
}: {
  invitation: Invitation
  onResend: (id: number) => void
  onRevoke: (id: number) => void
}) {
  const [resending, setResending] = useState(false)
  const [revoking, setRevoking] = useState(false)
  const t = useTranslations('dashboard.invitationsPage')
  const format = useFormatter()

  async function handleResend() {
    setResending(true)
    await onResend(invitation.id)
    setResending(false)
  }

  async function handleRevoke() {
    setRevoking(true)
    await onRevoke(invitation.id)
    setRevoking(false)
  }

  const statusVariant: Record<string, 'default' | 'secondary' | 'destructive' | 'outline'> = {
    pending: 'default',
    accepted: 'secondary',
    revoked: 'destructive',
    expired: 'outline',
  }

  return (
    <TableRow>
      <TableCell className="font-medium">{invitation.email}</TableCell>
      <TableCell>
        <span className="capitalize">
          {t(`roles.${invitation.role}` as Parameters<typeof t>[0])}
        </span>
      </TableCell>
      <TableCell className="text-sm text-muted-foreground">
        {invitation.brand ? invitation.brand.name : '—'}
      </TableCell>
      <TableCell className="text-sm text-muted-foreground">
        {invitation.invitedBy ? invitation.invitedBy.name || invitation.invitedBy.email : '—'}
      </TableCell>
      <TableCell className="text-sm text-muted-foreground">
        {format.dateTime(new Date(invitation.expiresAt), { dateStyle: 'medium' })}
      </TableCell>
      <TableCell>
        <Badge variant={statusVariant[invitation.status] ?? 'outline'}>
          {t(`statuses.${invitation.status}` as Parameters<typeof t>[0])}
        </Badge>
      </TableCell>
      <TableCell className="text-right">
        {invitation.status === 'pending' && (
          <div className="flex justify-end gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={handleResend}
              disabled={resending || revoking}
            >
              {resending ? t('resending') : t('resend')}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleRevoke}
              disabled={resending || revoking}
              className="text-destructive hover:text-destructive"
            >
              {revoking ? t('revoking') : t('revoke')}
            </Button>
          </div>
        )}
      </TableCell>
    </TableRow>
  )
}
