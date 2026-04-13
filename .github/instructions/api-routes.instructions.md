# API Routes

Related: `authentication.instructions.md`, `collections.instructions.md`, `AGENTS.md#endpoints`

## Route Structure

```
src/app/
├── api/
│   ├── auth/
│   │   ├── [...all]/
│   │   │   └── route.ts          # better-auth handler (sign-in, sign-up, 2FA, etc.)
│   │   ├── payload-bridge/
│   │   │   └── route.ts          # Bridge better-auth sessions to Payload CMS
│   │   ├── wordpress-token/
│   │   │   └── route.ts          # WordPress emergency token exchange
│   │   └── wp-challenge/
│   │       └── route.ts          # WordPress SSO challenge flow
│   ├── health/
│   │   └── route.ts              # Health check (for WordPress SSO plugin)
│   ├── offline-bundle/
│   │   └── route.ts              # PWA offline brand data bundle
│   ├── user-creations/
│   │   └── route.ts              # User creations CRUD
│   ├── v1/
│   │   └── templates/
│   │       └── route.ts          # RESTful template creation API
│   ├── wordpress-sso/
│   │   └── status/
│   │       └── route.ts          # WordPress SSO monitoring dashboard
│   └── wordpress-telemetry/
│       └── route.ts              # Emergency login telemetry receiver
└── (payload)/
    └── api/
        └── [...slug]/
            └── route.ts          # Payload REST API (auto-generated)
```

## Route Summary

| Route | Methods | Auth | Purpose |
|-------|---------|------|---------|
| `/api/auth/[...all]` | GET, POST | Built-in | All better-auth operations |
| `/api/auth/payload-bridge` | POST | Session | Bridge better-auth → Payload |
| `/api/auth/wordpress-token` | POST | HMAC | WordPress emergency token exchange |
| `/api/auth/wp-challenge` | POST | HMAC | WordPress SSO challenge flow |
| `/api/health` | GET | None | Health check for WordPress plugin |
| `/api/offline-bundle` | GET | None | PWA offline brand data bundle |
| `/api/user-creations` | GET, POST | Session | User creations CRUD |
| `/api/v1/templates` | POST | admin/creator | RESTful template creation |
| `/api/wordpress-sso/status` | GET | Admin | SSO monitoring dashboard data |
| `/api/wordpress-telemetry` | POST | HMAC | Emergency login audit telemetry |

## Authentication Check Pattern

Standard pattern for protected API routes:

```typescript
// src/app/api/user-creations/route.ts
import { getPayload } from 'payload'
import { headers as getHeaders } from 'next/headers'
import { NextResponse } from 'next/server'
import config from '@/payload.config'

export async function POST(request: Request) {
  try {
    // 1. Get headers and Payload instance
    const headers = await getHeaders()
    const payload = await getPayload({ config: await config })
    
    // 2. Authenticate user via Payload
    const { user } = await payload.auth({ headers })
    
    // 3. Check authentication
    if (!user) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    // 4. Parse request body
    const body = await request.json()

    // 5. Perform operation
    const creation = await payload.create({
      collection: 'user-creations',
      data: {
        name: body.name,
        template: body.template,
        canvasData: body.canvasData,
        status: body.status || 'draft',
        createdBy: user.id,
      },
    })

    return NextResponse.json({ doc: creation })
  } catch (error) {
    console.error('Error creating user creation:', error)
    return NextResponse.json(
      { error: 'Failed to save' },
      { status: 500 }
    )
  }
}
```

## Role-Based Authorization

```typescript
export async function DELETE(request: Request) {
  const headers = await getHeaders()
  const payload = await getPayload({ config: await config })
  const { user } = await payload.auth({ headers })

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  // Check role
  if (user.role !== 'admin') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  // Proceed with admin operation
  await payload.delete({
    collection: 'templates',
    id: body.id,
  })

  return NextResponse.json({ success: true })
}
```

## GET with Query Parameters

```typescript
export async function GET(request: Request) {
  const headers = await getHeaders()
  const payload = await getPayload({ config: await config })
  const { user } = await payload.auth({ headers })

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  // Parse URL params
  const { searchParams } = new URL(request.url)
  const page = parseInt(searchParams.get('page') || '1', 10)
  const limit = parseInt(searchParams.get('limit') || '10', 10)
  const status = searchParams.get('status')

  const creations = await payload.find({
    collection: 'user-creations',
    where: {
      createdBy: { equals: user.id },
      ...(status && { status: { equals: status } }),
    },
    page,
    limit,
    sort: '-createdAt',
    depth: 1,
  })

  return NextResponse.json(creations)
}
```

## Dynamic Route Segments

```typescript
// src/app/api/templates/[id]/route.ts
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const payload = await getPayload({ config: await config })

  try {
    const template = await payload.findByID({
      collection: 'templates',
      id,
      depth: 2,
    })

    return NextResponse.json({ doc: template })
  } catch (error) {
    return NextResponse.json(
      { error: 'Template not found' },
      { status: 404 }
    )
  }
}
```

## File Upload Handling

```typescript
export async function POST(request: Request) {
  const headers = await getHeaders()
  const payload = await getPayload({ config: await config })
  const { user } = await payload.auth({ headers })

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const formData = await request.formData()
  const file = formData.get('file') as File
  const alt = formData.get('alt') as string

  if (!file) {
    return NextResponse.json({ error: 'No file provided' }, { status: 400 })
  }

  // Convert File to Buffer for Payload
  const arrayBuffer = await file.arrayBuffer()
  const buffer = Buffer.from(arrayBuffer)

  const media = await payload.create({
    collection: 'media',
    data: {
      alt: alt || file.name,
    },
    file: {
      data: buffer,
      mimetype: file.type,
      name: file.name,
      size: file.size,
    },
  })

  return NextResponse.json({ doc: media })
}
```

## better-auth Handler

```typescript
// src/app/api/auth/[...all]/route.ts
import { auth } from "@/lib/auth"
import { toNextJsHandler } from "better-auth/next-js"

export const { POST, GET } = toNextJsHandler(auth)
```

This handles all better-auth routes:
- `POST /api/auth/sign-in/email` - Email/password login
- `POST /api/auth/sign-up/email` - Email/password signup
- `POST /api/auth/sign-out` - Logout
- `GET /api/auth/session` - Get current session
- `POST /api/auth/2fa/*` - 2FA operations (enable, disable, verify)
- `POST /api/auth/change-password` - Change password
- `POST /api/auth/reset-password` - Password reset
- `POST /api/auth/forget-password` - Forgot password flow
- Admin operations: `list-users`, `create-user`, `set-role`, `ban-user`, etc.

## Health Check

```typescript
// src/app/api/health/route.ts
// GET /api/health — Public, no auth
// Response: { status: "ok", timestamp, version }
// CORS: Allows requests from WORDPRESS_URL
// Used by WordPress SSO plugin to determine offline fallback
```

## Offline Bundle

```typescript
// GET /api/offline-bundle?brand=<slug>
// Generates denormalized bundle of all brand data for PWA offline caching
// Response: {
//   brand, colorPalettes, typographySpecs, logoSets,
//   imageryGuidelines, iconographyGuidelines, layoutSystems,
//   guidelines, mediaManifest, version (hash), generatedAt
// }
```

## WordPress SSO Status

```typescript
// GET /api/wordpress-sso/status — Admin only
// Returns SSO health dashboard data:
// {
//   connection: { reachable, latencyMs, pluginVersion, wpVersion, ssoUsersCount },
//   config: { wordpressUrl, ssoSecretConfigured, emergencyTokenDays, backupCodeCount },
//   userCount, recentEvents: [audit log entries]
// }
```

## WordPress Telemetry

```typescript
// POST /api/wordpress-telemetry
// Auth: HMAC-SHA256 signature + timestamp (5-min window)
// Rate limit: 60 requests/min per IP
// Body: { events: [{ email, method, success, ip_address, user_agent, failure_reason, timestamp }], wordpress_url }
// Zero-trust: logs data for audit, never modifies auth state
// Actions: Create sso-audit-log entries, send admin alerts for 3+ failures
```

## V1 Templates API

```typescript
// POST /api/v1/templates — Admin/creator roles only
// Body: { name, description, category, brandId, format, formatType, tags, canvasData }
// Creates new template with status=draft
```

## Error Handling Pattern

```typescript
import { APIError } from 'payload'

export async function POST(request: Request) {
  try {
    // ... operation
  } catch (error) {
    // Payload-specific errors
    if (error instanceof APIError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status }
      )
    }

    // Validation errors
    if (error.name === 'ValidationError') {
      return NextResponse.json(
        { error: 'Validation failed', details: error.data },
        { status: 400 }
      )
    }

    // Generic error
    console.error('API Error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
```

## Response Patterns

```typescript
// Success with data
return NextResponse.json({ doc: result })

// Success with list
return NextResponse.json({
  docs: results.docs,
  totalDocs: results.totalDocs,
  page: results.page,
  totalPages: results.totalPages,
})

// Created
return NextResponse.json({ doc: created }, { status: 201 })

// No content
return new NextResponse(null, { status: 204 })

// Error
return NextResponse.json({ error: 'Message' }, { status: 400 })
```

## Key Files

- `src/app/api/auth/[...all]/route.ts` - better-auth handler
- `src/app/api/auth/payload-bridge/route.ts` - better-auth → Payload bridge
- `src/app/api/auth/wordpress-token/route.ts` - WordPress token exchange
- `src/app/api/auth/wp-challenge/route.ts` - WordPress SSO challenge
- `src/app/api/health/route.ts` - Health check for WordPress plugin
- `src/app/api/offline-bundle/route.ts` - PWA offline brand data
- `src/app/api/user-creations/route.ts` - User creations CRUD
- `src/app/api/v1/templates/route.ts` - RESTful template API
- `src/app/api/wordpress-sso/status/route.ts` - SSO monitoring
- `src/app/api/wordpress-telemetry/route.ts` - Emergency login telemetry
- `src/lib/auth.ts` - better-auth server config
- `src/lib/rate-limiter.ts` - Auth & telemetry rate limiting

See `AGENTS.md#endpoints` for advanced patterns including:
- Custom Payload endpoints (added to collections)
- Route parameters
- Response helpers
