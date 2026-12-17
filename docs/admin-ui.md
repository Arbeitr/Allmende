# Admin UI

The platform has two separate admin surfaces:

| URL | What it is | Auth | Who |
|-----|-----------|------|-----|
| `/admin` | **Payload CMS admin panel** (`src/app/(payload)/`) — edit collections (brands, assets, templates, media, …) and the `PlatformSettings` global | Payload session (via `/api/auth/payload-bridge`) | `admin`, `sub-admin` (`Users.access.admin` = `isSubAdminOrAbove`) |
| `/dashboard` | **Frontend management pages** (`src/app/(frontend)/dashboard/`) — better-auth user management, invitations, feature flags, SSO monitoring | better-auth session | `admin`, `sub-admin` (sub-admin sees the overview only) |

## Dashboard Routes

| Route | Purpose | Access |
|-------|---------|--------|
| `/dashboard` | Overview cards linking to the pages below and to `/admin` | `admin`, `sub-admin` |
| `/dashboard/users` | better-auth user management | `admin` |
| `/dashboard/invitations` | Invitation management | `admin` |
| `/dashboard/settings` | Feature flags (`wordpressSsoEnabled`, `templateBuilderEnabled`, `yunohostSsoEnabled`) via `updatePlatformSettings` server action | `admin` |
| `/dashboard/wordpress-sso` | WordPress SSO status & monitoring | `admin` |
| `/dashboard/yunohost-sso` | OIDC SSO status & monitoring | `admin` |

## User Management (`/dashboard/users`)

- **User List**: Paginated table with search (`authClient.admin.listUsers`)
- **Role Management**: Change user roles (`setRole`)
- **Ban/Unban**: Temporarily or permanently ban users (`banUser` / `unbanUser`)
- **Delete User**: Permanently remove users (`removeUser`)

## Access Control

`src/app/(frontend)/dashboard/layout.tsx` is a client component that checks the better-auth session:

```typescript
const SUPER_ADMIN_ONLY_PATHS = [
  '/dashboard/users',
  '/dashboard/invitations',
  '/dashboard/settings',
  '/dashboard/wordpress-sso',
  '/dashboard/yunohost-sso',
]
// no session            → /login?redirect=/dashboard
// not admin/sub-admin   → /
// sub-admin on a SUPER_ADMIN_ONLY_PATH → /dashboard
```

The backing API routes enforce roles server-side independently (see [API Reference](./api-reference.md)).

## UI Components

### User Table

| Column | Description | Sortable |
|--------|-------------|----------|
| Avatar | User initials or image | No |
| Name | Display name | Yes |
| Email | Email address | Yes |
| Role | Badge (Super-Admin/Sub-Admin/Creator/Viewer) | Yes |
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

- **Set Role** - Submenu with role options
- **Ban User** - Opens ban dialog with reason/expiry
- **Unban User** - (shown if user is banned)
- **Delete User** - Confirmation dialog

## Page Structure

```
src/app/(frontend)/dashboard/
├── layout.tsx              # Client-side role guard (admin / sub-admin)
├── page.tsx                # Overview cards
├── users/page.tsx          # User management (admin)
├── invitations/page.tsx    # Invitation management (admin)
├── settings/page.tsx       # Feature flags (admin)
├── wordpress-sso/page.tsx  # WordPress SSO status & monitoring (admin)
└── yunohost-sso/page.tsx   # OIDC SSO status & monitoring (admin)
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

## WordPress SSO Dashboard

**Location**: `/dashboard/wordpress-sso` (admin only)

Displays aggregated SSO status from `/api/wordpress-sso/status`:
- Connection health and latency to WordPress
- Plugin version and WordPress version
- Active emergency tokens and remaining backup codes
- Recent audit log events
- Configuration summary

## OIDC SSO Dashboard

**Location**: `/dashboard/yunohost-sso` (admin only)

Visible only when the `yunohostSsoEnabled` feature flag is active in `PlatformSettings` (the API returns 403 otherwise). Shows data from `GET /api/yunohost-sso/status`:
- OIDC config presence flags (discovery URL, client ID, client secret — booleans only)
- Pocket-ID REST API health (`checkPocketIdHealth`)
- Number of active `yunohost_pending_sessions`
- Last 20 `SsoAuditLog` entries with `method: 'yunohost_oidc'`

See [Authentication → OIDC SSO](./authentication.md#oidc-sso-eg-pocket-id) for setup.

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

- **Create invitation** — enter an email address, optional role (`sub-admin`, `creator` or `viewer`), and optional brand assignment (brands loaded from `/api/brands/list`). Triggers an email via Resend with a 7-day registration link. With **SSO User (OIDC)** checked, first/last name are required and a Pocket-ID account is pre-provisioned.
- **Resend invitation** — refreshes the expiry window and resends the email.
- **Revoke invitation** — marks a pending invitation as `revoked` (audit record kept).
- **Retry** — for SSO invitations in `failed` status, re-attempts Pocket-ID provisioning (`POST /api/invitations/:id/retry`).

The invitation token is a 64-character hex value embedded in a registration URL: `/register?token=<token>` (SSO invitations: `/login?auto_yunohost=1&invitation=<token>`).

**Status lifecycle:** `pending` → `accepted` | `revoked` | `expired` | `failed` (SSO provisioning failed)

Daily limit: `INVITATION_DAILY_LIMIT` invitations per admin user per day (default: 10).
