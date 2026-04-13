import { NextRequest, NextResponse } from 'next/server'
import { getPayload } from 'payload'
import config from '@payload-config'
import { headers as getHeaders } from 'next/headers'

// POST /api/v1/templates - Create a new template
export async function POST(request: NextRequest) {
  try {
    const payload = await getPayload({ config })
    const requestHeaders = await getHeaders()

    // Get user from Payload auth
    const { user } = await payload.auth({ headers: requestHeaders })

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Check role
    if (!user.role || !['admin', 'creator'].includes(user.role)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const body = await request.json()

    // Validate required fields
    if (!body.name) {
      return NextResponse.json({ error: 'Name is required' }, { status: 400 })
    }

    // Create the template
    const template = await payload.create({
      collection: 'templates',
      data: {
        name: body.name,
        description: body.description,
        category: body.category,
        status: 'draft',
        brand: body.brandId,
        format: body.format,
        subcategory: body.formatType,
        tags: body.tags?.map((tag: string) => ({ tag })),
        canvasData: body.canvasData || {},
        editableElements: [],
        lockedElements: [],
      },
    })

    return NextResponse.json(template, { status: 201 })
  } catch (error) {
    console.error('Error creating template:', error)
    return NextResponse.json({ error: 'Failed to create template' }, { status: 500 })
  }
}
