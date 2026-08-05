# Admin User Management UI

A frontend admin interface for managing users at `/admin/users`.

## Features

- **User List**: Paginated table with search and filtering
- **Create User**: Admin can create users with specific roles
- **Edit User**: Update name, email
- **Role Management**: Change user roles inline
- **Ban/Unban**: Temporarily or permanently ban users
- **Delete User**: Permanently remove users

## Access Control

Only users with `role: "admin"` can access `/admin/*` routes.

```typescript
// src/app/(frontend)/admin/layout.tsx
export default async function AdminLayout({ children }) {
  const session = await auth.api.getSession({ headers: await headers() })
  
  if (!session?.user || session.user.role !== 'admin') {
    redirect('/')
  }
  
  return <AdminShell>{children}</AdminShell>
}
```

## UI Components

### User Table

| Column | Description | Sortable |
|--------|-------------|----------|
| Avatar | User initials or image | No |
| Name | Display name | Yes |
| Email | Email address | Yes |
| Role | Badge (Admin/Creator/Viewer) | Yes |
| Status | Active/Banned | Yes |
| Created | Registration date | Yes |
| Actions | Dropdown menu | No |

### Role Badges

```typescript
const roleBadgeColors = {
  admin: 'bg-red-100 text-red-800',
  creator: 'bg-blue-100 text-blue-800', 
  viewer: 'bg-gray-100 text-gray-800',
}
```

### Actions Dropdown

- **Edit** - Opens edit dialog
- **Set Role** - Submenu with role options
- **Reset Password** - Send password reset email
- **Ban User** - Opens ban dialog with reason/expiry
- **Unban User** - (shown if user is banned)
- **Delete User** - Confirmation dialog

## Page Structure

```
src/app/(frontend)/dashboard/
├── layout.tsx              # Admin role guard, sidebar
├── page.tsx                # Dashboard overview
├── users/
│   ├── page.tsx            # Server component, auth check
│   └── UsersTable.tsx      # Client component, data table
├── invitations/
│   └── page.tsx            # Invitation management (admin)
├── wordpress-sso/
│   └── page.tsx            # WordPress SSO status & monitoring
└── yunohost-sso/
    └── page.tsx            # YunoHost SSO status & monitoring (admin)
```

## API Usage

### Fetching Users

```typescript
'use client'
import { authClient } from '@/lib/auth-client'

const [users, setUsers] = useState([])
const [total, setTotal] = useState(0)

const fetchUsers = async (page = 1, search = '') => {
  const { data } = await authClient.admin.listUsers({
    query: {
      limit: 10,
      offset: (page - 1) * 10,
      sortBy: 'createdAt',
      sortDirection: 'desc',
      ...(search && {
        searchField: 'email',
        searchValue: search,
        searchOperator: 'contains',
      }),
    },
  })
  setUsers(data?.users || [])
  setTotal(data?.total || 0)
}
```

### Creating User

```typescript
const handleCreateUser = async (formData: FormData) => {
  const { data, error } = await authClient.admin.createUser({
    name: formData.get('name'),
    email: formData.get('email'),
    password: formData.get('password'),
    role: formData.get('role'),
  })
  
  if (error) {
    toast.error(error.message)
    return
  }
  
  toast.success('User created')
  fetchUsers()
}
```

### Changing Role

```typescript
const handleRoleChange = async (userId: string, newRole: string) => {
  const { error } = await authClient.admin.setRole({
    userId,
    role: newRole,
  })
  
  if (!error) {
    // Update local state
    setUsers(users.map(u => 
      u.id === userId ? { ...u, role: newRole } : u
    ))
  }
}
```

### Banning User

```typescript
const handleBanUser = async (userId: string, reason: string, days?: number) => {
  await authClient.admin.banUser({
    userId,
    banReason: reason,
    banExpiresIn: days ? days * 24 * 60 * 60 : undefined,
  })
}
```

## Screenshots

### User List
```
┌─────────────────────────────────────────────────────────────────┐
│  User Management                                                │
│  Manage platform users and their roles                          │
│                                                                 │
│  ┌────────────────────────────────┬─────────────────────────┐   │
│  │ 🔍 Search users...             │ [+ Create User]         │   │
│  └────────────────────────────────┴─────────────────────────┘   │
│                                                                 │
│  ┌──────┬─────────────────┬──────────────────┬────────┬─────┐   │
│  │      │ Name          ▲ │ Email            │ Role   │     │   │
│  ├──────┼─────────────────┼──────────────────┼────────┼─────┤   │
│  │  JD  │ John Doe        │ john@example.com │ Admin  │  ⋮  │   │
│  │  JS  │ Jane Smith      │ jane@example.com │ Creator│  ⋮  │   │
│  │  BW  │ Bob Wilson      │ bob@example.com  │ Viewer │  ⋮  │   │
│  └──────┴─────────────────┴──────────────────┴────────┴─────┘   │
│                                                                 │
│  ◀ Previous    Page 1 of 5    Next ▶     10 per page ▼         │
└─────────────────────────────────────────────────────────────────┘
```

### Create User Dialog
```
┌─────────────────────────────────────┐
│  Create New User                    │
├─────────────────────────────────────┤
│                                     │
│  Name                               │
│  ┌─────────────────────────────┐    │
│  │ John Doe                    │    │
│  └─────────────────────────────┘    │
│                                     │
│  Email                              │
│  ┌─────────────────────────────┐    │
│  │ john@example.com            │    │
│  └─────────────────────────────┘    │
│                                     │
│  Password                           │
│  ┌─────────────────────────────┐    │
│  │ ••••••••••••                │    │
│  └─────────────────────────────┘    │
│                                     │
│  Role                               │
│  ┌─────────────────────────────┐    │
│  │ Creator                   ▼ │    │
│  └─────────────────────────────┘    │
│                                     │
│         [Cancel]  [Create User]     │
└─────────────────────────────────────┘
```

## Keyboard Shortcuts

| Key | Action |
|-----|--------|
| `n` | Open create user dialog |
| `/` | Focus search input |
| `Escape` | Close dialogs |
| `←` `→` | Navigate pages |

## WordPress SSO Dashboard

**Location**: `/dashboard/wordpress-sso` (admin only)

Displays aggregated SSO status from `/api/wordpress-sso/status`:
- Connection health and latency to WordPress
- Plugin version and WordPress version
- Active emergency tokens and remaining backup codes
- Recent audit log events
- Configuration summary

## YunoHost SSO Dashboard

**Location**: `/dashboard/yunohost-sso` (admin only)

Visible only when the `yunohostSsoEnabled` feature flag is active in `PlatformSettings`. Shows the current state of the YunoHost OIDC integration:
- OIDC provider reachability (Pocket-ID discovery URL)
- Number of active `yunohost_pending_sessions`
- Recent `SsoAuditLog` entries filtered by `ssoProvider: 'yunohost'`
- JIT-provisioned user count and any pending invitations with `isYunohostUser: true`

## Two-Factor Authentication Settings

**Location**: `/settings/two-factor`

Users can:
- Enable/disable TOTP-based 2FA
- Scan QR code for authenticator app setup
- View and regenerate backup codes (10 codes, shown once)

## Emergency Access

**Location**: `/settings/emergency-access`

Users can:
- Generate new emergency credentials (30-day JWT + 10 backup codes)
- Download backup codes as text file
- View credential expiration status

## Invitations Management

**Location**: `/dashboard/invitations`

Admin-only page for managing team member invitations. The page lists all invitations with their current status and allows admins to:

- **Create invitation** — enter an email address, optional role (`creator` or `viewer`), and optional brand assignment. Triggers an email via Resend with a 7-day registration link.
- **Resend invitation** — refreshes the expiry window and resends the email.
- **Revoke invitation** — marks a pending invitation as `revoked` (audit record kept).

The invitation token is a 64-character hex value embedded in a registration URL: `/register?token=<token>`.

**Status lifecycle:** `pending` → `accepted` | `revoked` | `expired`

Daily limit: `INVITATION_DAILY_LIMIT` invitations per admin user per day (default: 10).
