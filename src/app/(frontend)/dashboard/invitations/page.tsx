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
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

interface Invitation {
  id: number
  email: string
  role: string
  status: 'pending' | 'accepted' | 'revoked' | 'expired' | 'failed'
  expiresAt: string
  createdAt: string
  brand?: { id: number; name: string } | null
  invitedBy?: { id: number; name?: string; email: string } | null
  isYunohostUser?: boolean
  firstName?: string
  lastName?: string
}

interface Brand {
  id: number
  name: string
}

export default function InvitationsPage() {
  const [invitations, setInvitations] = useState<Invitation[]>([])
  const [brands, setBrands] = useState<Brand[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)

  // Form state
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<'sub-admin' | 'creator' | 'viewer'>('viewer')
  const [brandId, setBrandId] = useState<number | undefined>(undefined)
  const [isYunohostUser, setIsYunohostUser] = useState(false)
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')

  const t = useTranslations('dashboard.invitationsPage')
  const tc = useTranslations('common')

  useEffect(() => {
    fetchInvitations()
    fetchBrands()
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

  async function fetchBrands() {
    try {
      const res = await fetch('/api/brands/list')
      if (!res.ok) return
      const data = await res.json()
      setBrands(Array.isArray(data) ? data : [])
    } catch {
      // Silently fail - brands are optional
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault()

    if (!email) {
      alert(t('emailRequired'))
      return
    }

    if (isYunohostUser && (!firstName || !lastName)) {
      alert(t('nameRequired'))
      return
    }

    try {
      setCreating(true)
      const res = await fetch('/api/invitations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email,
          role,
          ...(brandId ? { brand: brandId } : {}),
          isYunohostUser,
          ...(isYunohostUser ? { firstName, lastName } : {}),
        }),
      })

      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error || 'Failed')
      }

      alert(t('createSuccess'))
      // Reset form
      setEmail('')
      setRole('viewer')
      setBrandId(undefined)
      setIsYunohostUser(false)
      setFirstName('')
      setLastName('')
      fetchInvitations()
    } catch (err) {
      alert(t('createError', { error: (err as Error).message }))
    } finally {
      setCreating(false)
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

  async function handleRetry(id: number) {
    try {
      const res = await fetch(`/api/invitations/${id}/retry`, { method: 'POST' })
      if (!res.ok) throw new Error('Failed')
      alert(t('retrySuccess'))
      fetchInvitations()
    } catch {
      alert(t('retryError'))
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

      {/* Create Invitation Form */}
      <Card>
        <CardHeader>
          <CardTitle>{t('createNew')}</CardTitle>
          <CardDescription>{t('createDescription')}</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="email">{t('email')}</Label>
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={t('emailPlaceholder')}
                  required
                  disabled={creating}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="role">{t('role')}</Label>
                <Select
                  value={role}
                  onValueChange={(v) => setRole(v as 'sub-admin' | 'creator' | 'viewer')}
                >
                  <SelectTrigger id="role" disabled={creating}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="viewer">{t('roles.viewer')}</SelectItem>
                    <SelectItem value="creator">{t('roles.creator')}</SelectItem>
                    <SelectItem value="sub-admin">{t('roles.subAdmin')}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {brands.length > 0 && (
              <div className="space-y-2">
                <Label htmlFor="brand">
                  {t('brand')} ({t('optional')})
                </Label>
                <Select
                  value={brandId?.toString() || 'none'}
                  onValueChange={(v) => setBrandId(v === 'none' ? undefined : parseInt(v))}
                >
                  <SelectTrigger id="brand" disabled={creating}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">{t('noBrand')}</SelectItem>
                    {brands.map((b) => (
                      <SelectItem key={b.id} value={b.id.toString()}>
                        {b.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {/* YunoHost User Checkbox */}
            <div className="space-y-4 rounded-lg border p-4">
              <div className="flex items-start space-x-3">
                <Checkbox
                  id="isYunohostUser"
                  checked={isYunohostUser}
                  onCheckedChange={(checked) => setIsYunohostUser(checked === true)}
                  disabled={creating}
                />
                <div className="space-y-1">
                  <Label
                    htmlFor="isYunohostUser"
                    className="cursor-pointer font-semibold leading-none"
                  >
                    {t('yunohostUser')}
                  </Label>
                  <p className="text-sm text-muted-foreground">{t('yunohostUserDescription')}</p>
                </div>
              </div>

              {/* Name fields (conditional) */}
              {isYunohostUser && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="firstName">
                      {t('firstName')} <span className="text-destructive">*</span>
                    </Label>
                    <Input
                      id="firstName"
                      type="text"
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      placeholder={t('firstNamePlaceholder')}
                      required={isYunohostUser}
                      disabled={creating}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="lastName">
                      {t('lastName')} <span className="text-destructive">*</span>
                    </Label>
                    <Input
                      id="lastName"
                      type="text"
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      placeholder={t('lastNamePlaceholder')}
                      required={isYunohostUser}
                      disabled={creating}
                    />
                  </div>
                </div>
              )}
            </div>

            <Button type="submit" disabled={creating}>
              {creating ? t('creating') : t('sendInvitation')}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Invitations List */}
      {invitations.length === 0 ? (
        <p className="py-8 text-center text-muted-foreground">{t('noInvitations')}</p>
      ) : (
        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('email')}</TableHead>
                <TableHead>{t('type')}</TableHead>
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
                  onRetry={handleRetry}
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
  onRetry,
}: {
  invitation: Invitation
  onResend: (id: number) => void
  onRevoke: (id: number) => void
  onRetry: (id: number) => void
}) {
  const [resending, setResending] = useState(false)
  const [revoking, setRevoking] = useState(false)
  const [retrying, setRetrying] = useState(false)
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

  async function handleRetry() {
    setRetrying(true)
    await onRetry(invitation.id)
    setRetrying(false)
  }

  const statusVariant: Record<string, 'default' | 'secondary' | 'destructive' | 'outline'> = {
    pending: 'default',
    accepted: 'secondary',
    revoked: 'destructive',
    expired: 'outline',
    failed: 'destructive',
  }

  return (
    <TableRow>
      <TableCell className="font-medium">{invitation.email}</TableCell>
      <TableCell>
        {invitation.isYunohostUser ? (
          <Badge variant="outline" className="bg-blue-50">
            YunoHost
          </Badge>
        ) : (
          <Badge variant="outline">Email/Password</Badge>
        )}
      </TableCell>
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
        <div className="flex items-center gap-2">
          <Badge variant={statusVariant[invitation.status] ?? 'outline'}>
            {t(`statuses.${invitation.status}` as Parameters<typeof t>[0])}
          </Badge>
          {invitation.status === 'failed' && <span className="text-sm text-destructive">⚠️</span>}
        </div>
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
        {invitation.status === 'failed' && (
          <div className="flex justify-end gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={handleRetry}
              disabled={retrying}
              className="text-blue-600 hover:text-blue-700"
            >
              {retrying ? t('retrying') : t('retry')}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleRevoke}
              disabled={retrying || revoking}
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
