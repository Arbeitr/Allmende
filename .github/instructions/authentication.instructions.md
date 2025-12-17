# Authentication

Related: `api-routes.instructions.md`, `collections.instructions.md`, `AGENTS.md#access-control`

## Dual Auth Architecture

The platform uses **two authentication systems**:

| System | Purpose | Where Used |
|--------|---------|------------|
| **Payload CMS Auth** | Admin panel, API routes, Server Components | `/admin`, API routes, server-side |
| **better-auth** | Frontend sessions, SSO-ready | Client components, frontend auth UI |

## Roles

Three roles with hierarchical permissions:

```typescript
// src/collections/Users.ts
{
  name: 'role',
  type: 'select',
  required: true,
  defaultValue: 'viewer',
  options: [
    { label: 'Admin', value: 'admin' },     // Full access
    { label: 'Editor', value: 'editor' },   // Create/edit content
    { label: 'Viewer', value: 'viewer' },   // Read-only access
  ],
  access: {
    update: ({ req }) => req.user?.role === 'admin',  // Only admins change roles
  },
}
```

## Payload Auth (Server-Side)

### In API Routes

```typescript
// src/app/api/user-creations/route.ts
import { getPayload } from 'payload'
import { headers as getHeaders } from 'next/headers'
import config from '@/payload.config'

export async function POST(request: Request) {
  const headers = await getHeaders()
  const payload = await getPayload({ config: await config })
  
  // Authenticate request using Payload
  const { user } = await payload.auth({ headers })
  
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  
  // User is authenticated, proceed with operation
  const creation = await payload.create({
    collection: 'user-creations',
    data: {
      ...body,
      createdBy: user.id,
    },
  })
}
```

### In Server Components

```typescript
// Server components don't have session context by default
// Use Payload Local API directly for public data
import { getPayload } from 'payload'
import config from '@/payload.config'

export default async function Page() {
  const payload = await getPayload({ config: await config })
  
  // This runs with full admin access (Local API default)
  const { docs } = await payload.find({
    collection: 'templates',
    where: { status: { equals: 'published' } },
  })
}
```

## better-auth (Frontend)

### Server Configuration

```typescript
// src/lib/auth.ts
import { betterAuth } from "better-auth"
import { Pool } from "pg"

export const auth = betterAuth({
  database: new Pool({
    connectionString: process.env.DATABASE_URI,
  }),
  
  baseURL: process.env.BETTER_AUTH_URL,
  secret: process.env.BETTER_AUTH_SECRET,
  
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: process.env.NODE_ENV === "production",
  },
  
  session: {
    expiresIn: 60 * 60 * 24 * 7,  // 7 days
    updateAge: 60 * 60 * 24,      // Refresh within 1 day of expiry
    cookieCache: {
      enabled: true,
      maxAge: 60 * 5,             // 5 minute cache
    },
  },
  
  user: {
    additionalFields: {
      role: {
        type: "string",
        defaultValue: "viewer",
        input: false,  // Prevent role setting during signup
      },
    },
  },
})

export type Session = typeof auth.$Infer.Session
export type User = typeof auth.$Infer.Session.user
```

### Client Configuration

```typescript
// src/lib/auth-client.ts
"use client"
import { createAuthClient } from "better-auth/react"

export const authClient = createAuthClient({
  baseURL: process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
})

export const { signIn, signUp, signOut, useSession, getSession } = authClient
```

### API Handler

```typescript
// src/app/api/auth/[...all]/route.ts
import { auth } from "@/lib/auth"
import { toNextJsHandler } from "better-auth/next-js"

export const { POST, GET } = toNextJsHandler(auth)
```

### Client Usage

```typescript
'use client'
import { useSession, signIn, signOut } from '@/lib/auth-client'

export function AuthButton() {
  const { data: session, isPending } = useSession()
  
  if (isPending) return <Spinner />
  
  if (session?.user) {
    return (
      <button onClick={() => signOut()}>
        Sign out ({session.user.email})
      </button>
    )
  }
  
  return (
    <button onClick={() => signIn.email({ email, password })}>
      Sign in
    </button>
  )
}
```

## Access Control Patterns

### Public Read

```typescript
access: {
  read: () => true,  // Anyone can read
}
```

### Authenticated Only

```typescript
access: {
  read: ({ req }) => Boolean(req.user),
}
```

### Role-Gated

```typescript
access: {
  create: ({ req }) => ['admin', 'editor'].includes(req.user?.role || ''),
  update: ({ req }) => ['admin', 'editor'].includes(req.user?.role || ''),
  delete: ({ req }) => req.user?.role === 'admin',
}
```

### Owner-Scoped (Row-Level)

```typescript
access: {
  read: ({ req }) => {
    if (!req.user) return false
    if (req.user.role === 'admin') return true
    return { createdBy: { equals: req.user.id } }  // Query constraint
  },
}
```

### Visibility-Based (Three Tiers)

```typescript
// Used in Guidelines, Media collections
access: {
  read: ({ req }) => {
    if (!req.user) return { visibility: { equals: 'public' } }
    if (['admin', 'editor'].includes(req.user.role || '')) return true
    return { visibility: { in: ['public', 'authenticated'] } }
  },
}
```

## Environment Variables

```bash
# Payload Auth
PAYLOAD_SECRET=your-payload-secret-min-32-chars

# better-auth
BETTER_AUTH_SECRET=your-better-auth-secret
BETTER_AUTH_URL=http://localhost:3000

# Database (shared)
DATABASE_URI=postgresql://user:pass@localhost:5432/brand_platform
```

## Key Files

- `src/collections/Users.ts` - User collection with roles
- `src/lib/auth.ts` - better-auth server configuration
- `src/lib/auth-client.ts` - better-auth client hooks
- `src/app/api/auth/[...all]/route.ts` - better-auth API handler

## Security Notes

See `AGENTS.md#access-control` for:
- Field-level access control
- Async access checks
- Common access patterns
- Security gotchas (Local API bypasses access by default)
