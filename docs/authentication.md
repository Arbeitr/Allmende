# Authentication

Brand Platform uses [better-auth](https://www.better-auth.com/) for authentication with the Admin plugin for user management.

## Configuration

### Server Setup (`src/lib/auth.ts`)

```typescript
import { betterAuth } from "better-auth"
import { admin } from "better-auth/plugins"
import { Pool } from "pg"

export const auth = betterAuth({
  database: new Pool({
    connectionString: process.env.DATABASE_URI,
  }),
  
  baseURL: process.env.BETTER_AUTH_URL,
  secret: process.env.BETTER_AUTH_SECRET,
  
  // Email/password authentication
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: process.env.NODE_ENV === "production",
  },
  
  // Session configuration
  session: {
    expiresIn: 60 * 60 * 24 * 7,  // 7 days
    updateAge: 60 * 60 * 24,      // Refresh if < 1 day left
    cookieCache: {
      enabled: true,
      maxAge: 60 * 5,             // 5 minute cache
    },
  },
  
  // User fields
  user: {
    additionalFields: {
      role: {
        type: "string",
        required: false,
        defaultValue: "viewer",
        input: false,  // Can't set during signup
      },
    },
  },
  
  // Admin plugin for user management
  plugins: [
    admin({
      defaultRole: "viewer",
      adminRoles: ["admin"],
    }),
  ],
  
  // Cross-subdomain cookies (for production)
  advanced: {
    crossSubDomainCookies: {
      enabled: process.env.NODE_ENV === "production",
      domain: ".yourdomain.com",  // Set in production
    },
  },
})
```

### Client Setup (`src/lib/auth-client.ts`)

```typescript
"use client"

import { createAuthClient } from "better-auth/react"
import { adminClient } from "better-auth/client/plugins"

export const authClient = createAuthClient({
  baseURL: process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
  plugins: [adminClient()],
})

export const {
  signIn,
  signUp,
  signOut,
  useSession,
  getSession,
} = authClient
```

## Usage

### Sign In

```typescript
import { signIn } from '@/lib/auth-client'

const handleLogin = async (email: string, password: string) => {
  const { data, error } = await signIn.email({
    email,
    password,
    callbackURL: '/dashboard',
  })
  
  if (error) {
    console.error('Login failed:', error.message)
  }
}
```

### Sign Up

```typescript
import { signUp } from '@/lib/auth-client'

const handleSignUp = async (name: string, email: string, password: string) => {
  const { data, error } = await signUp.email({
    name,
    email,
    password,
  })
  // New user gets role: "viewer" by default
}
```

### Check Session (Client Component)

```typescript
'use client'
import { useSession } from '@/lib/auth-client'

export function UserInfo() {
  const { data: session, isPending } = useSession()
  
  if (isPending) return <Spinner />
  if (!session) return <LoginButton />
  
  return <span>Hello, {session.user.name}</span>
}
```

### Check Session (Server Component)

```typescript
import { auth } from '@/lib/auth'
import { headers } from 'next/headers'

export default async function ProtectedPage() {
  const session = await auth.api.getSession({
    headers: await headers(),
  })
  
  if (!session) {
    redirect('/login')
  }
  
  return <div>Welcome, {session.user.name}</div>
}
```

### Sign Out

```typescript
import { signOut } from '@/lib/auth-client'

const handleLogout = async () => {
  await signOut({
    fetchOptions: {
      onSuccess: () => {
        router.push('/login')
      },
    },
  })
}
```

## Admin Operations

Requires user with `role: "admin"`.

### List Users

```typescript
const { data } = await authClient.admin.listUsers({
  query: {
    limit: 50,
    offset: 0,
    sortBy: 'createdAt',
    sortDirection: 'desc',
    searchField: 'email',
    searchValue: 'john',
    searchOperator: 'contains',
  },
})
// data.users, data.total
```

### Create User

```typescript
const { data, error } = await authClient.admin.createUser({
  email: 'newuser@example.com',
  password: 'securePassword123',
  name: 'New User',
  role: 'creator',
})
```

### Set Role

```typescript
await authClient.admin.setRole({
  userId: 'user-id',
  role: 'admin',  // or 'creator', 'viewer'
})
```

### Ban/Unban User

```typescript
// Ban with reason and expiry
await authClient.admin.banUser({
  userId: 'user-id',
  banReason: 'Violation of terms',
  banExpiresIn: 60 * 60 * 24 * 7,  // 7 days
})

// Unban
await authClient.admin.unbanUser({
  userId: 'user-id',
})
```

### Delete User

```typescript
await authClient.admin.removeUser({
  userId: 'user-id',
})
```

### Impersonate User

```typescript
// Start impersonation (creates session as target user)
await authClient.admin.impersonateUser({
  userId: 'user-id',
})

// Stop impersonation (return to admin account)
await authClient.admin.stopImpersonating()
```

## Database Migration

After configuring better-auth, run the migration to create/update tables:

```bash
pnpm dlx @better-auth/cli migrate
```

This adds the required tables (`user`, `session`, `account`, `verification`) and the admin plugin fields (`role`, `banned`, `banReason`, `banExpires`).

## Environment Variables

```env
# Required
DATABASE_URI=postgresql://user:pass@localhost:5432/brandplatform
BETTER_AUTH_URL=http://localhost:3000
BETTER_AUTH_SECRET=generate-with-openssl-rand-hex-32

# Frontend (for client-side)
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

Generate secrets:
```bash
openssl rand -hex 32
```
