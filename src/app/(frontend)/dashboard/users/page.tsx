"use client"

import { useState, useEffect } from "react"
import { authClient } from "@/lib/auth-client"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

interface User {
  id: string
  name: string
  email: string
  role: "admin" | "creator" | "viewer"
  emailVerified: boolean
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
 * 
 * Uses better-auth admin plugin API
 */
export default function AdminUsersPage() {
  const [users, setUsers] = useState<User[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [showCreateForm, setShowCreateForm] = useState(false)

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
      setError("Failed to fetch users")
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  async function handleRoleChange(userId: string, newRole: string) {
    try {
      await authClient.admin.setRole({
        userId,
        role: newRole as "admin" | "user", // Type assertion for better-auth
      })
      // Refresh the list
      fetchUsers()
    } catch (err) {
      console.error("Failed to update role:", err)
      alert("Failed to update role")
    }
  }

  async function handleBanUser(userId: string) {
    if (!confirm("Are you sure you want to ban this user?")) return
    
    try {
      await authClient.admin.banUser({
        userId,
      })
      fetchUsers()
    } catch (err) {
      console.error("Failed to ban user:", err)
      alert("Failed to ban user")
    }
  }

  async function handleUnbanUser(userId: string) {
    try {
      await authClient.admin.unbanUser({
        userId,
      })
      fetchUsers()
    } catch (err) {
      console.error("Failed to unban user:", err)
      alert("Failed to unban user")
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    )
  }

  if (error) {
    return (
      <div className="rounded-lg border border-destructive bg-destructive/10 p-4">
        <p className="text-destructive">{error}</p>
        <Button onClick={fetchUsers} variant="outline" className="mt-2">
          Retry
        </Button>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">Users</h2>
          <p className="text-muted-foreground">
            {users.length} user{users.length !== 1 ? "s" : ""} total
          </p>
        </div>
        <Button onClick={() => setShowCreateForm(true)}>
          Create User
        </Button>
      </div>

      {/* Create User Form */}
      {showCreateForm && (
        <CreateUserForm 
          onClose={() => setShowCreateForm(false)} 
          onCreated={fetchUsers}
        />
      )}

      {/* Users Table */}
      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Role</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Created</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {users.map((user) => (
              <TableRow key={user.id}>
                <TableCell className="font-medium">
                  {user.name || "—"}
                </TableCell>
                <TableCell>{user.email}</TableCell>
                <TableCell>
                  <RoleSelect 
                    currentRole={user.role} 
                    onChange={(role) => handleRoleChange(user.id, role)}
                  />
                </TableCell>
                <TableCell>
                  {user.emailVerified ? (
                    <Badge variant="default">Verified</Badge>
                  ) : (
                    <Badge variant="secondary">Unverified</Badge>
                  )}
                </TableCell>
                <TableCell className="text-sm text-muted-foreground">
                  {new Date(user.createdAt).toLocaleDateString()}
                </TableCell>
                <TableCell className="text-right">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleBanUser(user.id)}
                    className="text-destructive hover:text-destructive"
                  >
                    Ban
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}

/**
 * Role Select Dropdown
 */
function RoleSelect({ 
  currentRole, 
  onChange 
}: { 
  currentRole: string
  onChange: (role: string) => void 
}) {
  return (
    <select
      value={currentRole}
      onChange={(e) => onChange(e.target.value)}
      className="rounded-md border bg-background px-2 py-1 text-sm"
    >
      <option value="admin">Admin</option>
      <option value="creator">Creator</option>
      <option value="viewer">Viewer</option>
    </select>
  )
}

/**
 * Create User Form
 */
function CreateUserForm({ 
  onClose, 
  onCreated 
}: { 
  onClose: () => void
  onCreated: () => void 
}) {
  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [role, setRole] = useState("viewer")
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    
    try {
      setSubmitting(true)
      await authClient.admin.createUser({
        name,
        email,
        password,
        role: role as "admin" | "user", // Type assertion for better-auth
      })
      onCreated()
      onClose()
    } catch (err) {
      console.error("Failed to create user:", err)
      alert("Failed to create user")
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="rounded-lg border bg-card p-6">
      <h3 className="mb-4 text-lg font-semibold">Create New User</h3>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="mb-1 block text-sm font-medium">Name</label>
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="John Doe"
            required
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium">Email</label>
          <Input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="john@example.com"
            required
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium">Password</label>
          <Input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            required
            minLength={8}
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium">Role</label>
          <select
            value={role}
            onChange={(e) => setRole(e.target.value)}
            className="w-full rounded-md border bg-background px-3 py-2"
          >
            <option value="admin">Admin</option>
            <option value="creator">Creator</option>
            <option value="viewer">Viewer</option>
          </select>
        </div>
        <div className="flex gap-2">
          <Button type="submit" disabled={submitting}>
            {submitting ? "Creating..." : "Create User"}
          </Button>
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
        </div>
      </form>
    </div>
  )
}
