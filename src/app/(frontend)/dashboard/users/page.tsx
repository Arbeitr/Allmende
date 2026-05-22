'use client'

import { useState, useEffect } from 'react'
import { useTranslations, useFormatter } from 'next-intl'
import { authClient } from '@/lib/auth-client'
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
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'

interface User {
  id: string
  name: string
  email: string
  role: 'admin' | 'creator' | 'viewer'
  emailVerified: boolean
  banned?: boolean
  createdAt: string
  updatedAt: string
}

/**
 * Admin Users Page
 *
 * Lists all users in the system with ability to:
 * - View user details
 * - Change user roles
 * - Create new users
 * - Ban/unban users
 * - Delete users (syncs to WordPress)
 *
 * Uses better-auth admin plugin API
 */
export default function AdminUsersPage() {
  const [users, setUsers] = useState<User[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [showCreateForm, setShowCreateForm] = useState(false)
  const [userToDelete, setUserToDelete] = useState<User | null>(null)
  const [deleting, setDeleting] = useState(false)
  const t = useTranslations('dashboard.usersPage')
  const tc = useTranslations('common')

  // Fetch users on mount
  useEffect(() => {
    fetchUsers()
  }, [])

  async function fetchUsers() {
    try {
      setLoading(true)
      const response = await authClient.admin.listUsers({
        query: {
          limit: 100,
        },
      })

      if (response.data) {
        setUsers(response.data.users as User[])
      }
    } catch (err) {
      setError(t('fetchError'))
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  async function handleRoleChange(userId: string, newRole: string) {
    try {
      await authClient.admin.setRole({
        userId,
        role: newRole as 'admin' | 'user', // Type assertion for better-auth
      })
      // Refresh the list
      fetchUsers()
    } catch (err) {
      console.error('Failed to update role:', err)
      alert(t('updateRoleError'))
    }
  }

  async function handleBanUser(userId: string) {
    if (!confirm(t('confirmBan'))) return

    try {
      await authClient.admin.banUser({
        userId,
      })
      fetchUsers()
    } catch (err) {
      console.error('Failed to ban user:', err)
      alert(t('banError'))
    }
  }

  async function handleUnbanUser(userId: string) {
    try {
      await authClient.admin.unbanUser({
        userId,
      })
      fetchUsers()
    } catch (err) {
      console.error('Failed to unban user:', err)
      alert(t('unbanError'))
    }
  }

  async function handleDeleteUser() {
    if (!userToDelete) return

    try {
      setDeleting(true)
      await authClient.admin.removeUser({
        userId: userToDelete.id,
      })
      setUserToDelete(null)
      fetchUsers()
    } catch (err) {
      console.error('Failed to delete user:', err)
      alert(t('deleteError'))
    } finally {
      setDeleting(false)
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
          <Button onClick={fetchUsers} variant="outline" className="mt-2">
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
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">{t('title')}</h2>
          <p className="text-muted-foreground">{t('totalUsers', { count: users.length })}</p>
        </div>
        <Button onClick={() => setShowCreateForm(true)}>{t('inviteUser')}</Button>
      </div>

      {/* Invite User Form */}
      {showCreateForm && (
        <InviteUserForm onClose={() => setShowCreateForm(false)} onCreated={fetchUsers} />
      )}

      {/* Users Table */}
      <UsersTable
        users={users}
        onRoleChange={handleRoleChange}
        onBanUser={handleBanUser}
        onUnbanUser={handleUnbanUser}
        onDeleteUser={(user) => setUserToDelete(user)}
      />

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={!!userToDelete} onOpenChange={(open) => !open && setUserToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('deleteConfirmTitle')}</AlertDialogTitle>
            <AlertDialogDescription>
              {t('deleteConfirmDescription', { email: userToDelete?.email || '' })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>{tc('cancel')}</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteUser}
              disabled={deleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleting ? t('deleting') : tc('delete')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

/**
 * Users Table Component
 */
function UsersTable({
  users,
  onRoleChange,
  onBanUser,
  onUnbanUser,
  onDeleteUser,
}: {
  users: User[]
  onRoleChange: (userId: string, role: string) => void
  onBanUser: (userId: string) => void
  onUnbanUser: (userId: string) => void
  onDeleteUser: (user: User) => void
}) {
  const t = useTranslations('dashboard.usersPage')
  const format = useFormatter()

  return (
    <div className="rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t('name')}</TableHead>
            <TableHead>{t('email')}</TableHead>
            <TableHead>{t('role')}</TableHead>
            <TableHead>{t('status')}</TableHead>
            <TableHead>{t('created')}</TableHead>
            <TableHead className="text-right">{t('actions')}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {users.map((user) => (
            <TableRow key={user.id}>
              <TableCell className="font-medium">{user.name || '—'}</TableCell>
              <TableCell>{user.email}</TableCell>
              <TableCell>
                <RoleSelect
                  currentRole={user.role}
                  onChange={(role) => onRoleChange(user.id, role)}
                />
              </TableCell>
              <TableCell>
                <div className="flex flex-col gap-1">
                  {user.emailVerified ? (
                    <Badge variant="default">{t('verified')}</Badge>
                  ) : (
                    <Badge variant="secondary">{t('unverified')}</Badge>
                  )}
                  {user.banned && <Badge variant="destructive">{t('banned')}</Badge>}
                </div>
              </TableCell>
              <TableCell className="text-sm text-muted-foreground">
                {format.dateTime(new Date(user.createdAt), { dateStyle: 'medium' })}
              </TableCell>
              <TableCell className="text-right">
                <div className="flex justify-end gap-2">
                  {user.banned ? (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => onUnbanUser(user.id)}
                      className="text-green-600 hover:text-green-700"
                    >
                      {t('unban')}
                    </Button>
                  ) : (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => onBanUser(user.id)}
                      className="text-amber-600 hover:text-amber-700"
                    >
                      {t('ban')}
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => onDeleteUser(user)}
                    className="text-destructive hover:text-destructive"
                  >
                    {t('delete')}
                  </Button>
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}

/**
 * Role Select Dropdown
 */
function RoleSelect({
  currentRole,
  onChange,
}: {
  currentRole: string
  onChange: (role: string) => void
}) {
  const t = useTranslations('dashboard.usersPage.roles')

  return (
    <select
      value={currentRole}
      onChange={(e) => onChange(e.target.value)}
      className="rounded-md border bg-background px-2 py-1 text-sm"
    >
      <option value="admin">{t('admin')}</option>
      <option value="creator">{t('creator')}</option>
      <option value="viewer">{t('viewer')}</option>
    </select>
  )
}

/**
 * Invite User Form
 */
function InviteUserForm({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
  const [email, setEmail] = useState('')
  const [role, setRole] = useState('viewer')
  const [brandId, setBrandId] = useState<string>('')
  const [brands, setBrands] = useState<{ id: number; name: string }[]>([])
  const [submitting, setSubmitting] = useState(false)
  const [success, setSuccess] = useState<string | null>(null)
  const t = useTranslations('dashboard.usersPage')
  const tf = useTranslations('dashboard.usersPage.inviteForm')
  const tr = useTranslations('dashboard.usersPage.roles')
  const tc = useTranslations('common')

  useEffect(() => {
    fetch('/api/brands/list', { credentials: 'include' })
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data)) setBrands(data)
      })
      .catch(() => {})
  }, [])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSubmitting(true)
    setSuccess(null)

    try {
      const body: Record<string, unknown> = { email, role }
      if (brandId) body.brand = Number(brandId)

      const res = await fetch('/api/invitations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })

      if (res.ok) {
        setSuccess(tf('successMessage', { email }))
        setEmail('')
        setRole('viewer')
        setBrandId('')
        onCreated()
      } else {
        const data = await res.json()
        if (res.status === 409) {
          alert(tf('errorAlreadyInvited'))
        } else if (res.status === 429) {
          alert(tf('errorRateLimited'))
        } else {
          alert(data.error || tf('errorGeneric'))
        }
      }
    } catch {
      alert(tf('errorGeneric'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="rounded-lg border bg-card p-6">
      <h3 className="mb-4 text-lg font-semibold">{tf('title')}</h3>
      {success && (
        <div className="mb-4 rounded-md bg-green-50 p-3 text-sm text-green-700">{success}</div>
      )}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="mb-1 block text-sm font-medium">{t('email')}</label>
          <Input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={tf('emailPlaceholder')}
            required
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium">{t('role')}</label>
          <select
            value={role}
            onChange={(e) => setRole(e.target.value)}
            className="w-full rounded-md border bg-background px-3 py-2"
          >
            <option value="creator">{tr('creator')}</option>
            <option value="viewer">{tr('viewer')}</option>
          </select>
        </div>
        {brands.length > 0 && (
          <div>
            <label className="mb-1 block text-sm font-medium">{tf('brand')}</label>
            <select
              value={brandId}
              onChange={(e) => setBrandId(e.target.value)}
              className="w-full rounded-md border bg-background px-3 py-2"
            >
              <option value="">{tf('noBrand')}</option>
              {brands.map((b) => (
                <option key={b.id} value={String(b.id)}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>
        )}
        <div className="flex gap-2">
          <Button type="submit" disabled={submitting}>
            {submitting ? tf('sending') : tf('send')}
          </Button>
          <Button type="button" variant="outline" onClick={onClose}>
            {tc('cancel')}
          </Button>
        </div>
      </form>
    </div>
  )
}
