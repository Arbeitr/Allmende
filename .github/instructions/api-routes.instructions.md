# API Routes

Related: `authentication.instructions.md`, `collections.instructions.md`, `AGENTS.md#endpoints`

## Route Structure

```
src/app/
├── api/
│   ├── auth/
│   │   └── [...all]/
│   │       └── route.ts      # better-auth handler
│   └── user-creations/
│       └── route.ts          # Custom CRUD endpoint
└── (payload)/
    └── api/
        └── [...slug]/
            └── route.ts      # Payload REST API (auto-generated)
```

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
- `POST /api/auth/sign-in`
- `POST /api/auth/sign-up`
- `POST /api/auth/sign-out`
- `GET /api/auth/session`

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

- `src/app/api/user-creations/route.ts` - CRUD example with auth
- `src/app/api/auth/[...all]/route.ts` - better-auth handler
- `src/lib/auth.ts` - better-auth server config

See `AGENTS.md#endpoints` for advanced patterns including:
- Custom Payload endpoints (added to collections)
- Route parameters
- Response helpers
