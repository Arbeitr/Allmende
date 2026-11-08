import { NextRequest, NextResponse } from 'next/server'
import { getPayload } from 'payload'
import config from '@payload-config'
import { headers as getHeaders } from 'next/headers'
import { z } from 'zod'

const UpdateTemplateSchema = z.object({
  name: z.string().min(1).optional(),
  description: z.string().optional(),
  canvasData: z.record(z.string(), z.unknown()).optional(),
  editableElements: z.array(z.unknown()).optional(),
  lockedElements: z.array(z.unknown()).optional(),
  status: z.string().optional(),
  brand: z.union([z.string(), z.number()]).nullable().optional(),
  thumbnail: z.union([z.string(), z.number()]).nullable().optional(),
})

interface RouteParams {
  params: Promise<{ id: string }>
}

// GET /api/v1/templates/[id] - Get a template by ID
export async function GET(request: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params
    const payload = await getPayload({ config })
    const requestHeaders = await getHeaders()

    // Get user from Payload auth
    const { user } = await payload.auth({ headers: requestHeaders })

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const template = await payload.findByID({
      collection: 'templates',
      id,
      depth: 2,
      populate: { users: { name: true } },
      user,
      overrideAccess: false,
    })

    if (!template) {
      return NextResponse.json({ error: 'Template not found' }, { status: 404 })
    }

    return NextResponse.json(template)
  } catch (error) {
    console.error('Error fetching template:', error)
    return NextResponse.json({ error: 'Failed to fetch template' }, { status: 500 })
  }
}

// PATCH /api/v1/templates/[id] - Update a template
export async function PATCH(request: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params
    const payload = await getPayload({ config })
    const requestHeaders = await getHeaders()

    // Get user from Payload auth
    const { user } = await payload.auth({ headers: requestHeaders })

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Check role - allow admin, sub-admin, and creator roles
    if (!user.role || !['admin', 'sub-admin', 'creator'].includes(user.role)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    // Verify ownership - non-admin creators can only update their own templates
    const existingTemplate = await payload.findByID({
      collection: 'templates',
      id,
      depth: 0,
      select: { createdBy: true },
      user,
      overrideAccess: false,
      disableErrors: true,
    })

    if (!existingTemplate) {
      return NextResponse.json({ error: 'Template not found' }, { status: 404 })
    }

    if (
      user.role !== 'admin' &&
      user.role !== 'sub-admin' &&
      existingTemplate.createdBy !== user.id
    ) {
      return NextResponse.json(
        { error: 'Forbidden - You can only edit your own templates' },
        { status: 403 },
      )
    }

    const raw = await request.json()
    const parsed = UpdateTemplateSchema.safeParse(raw)

    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: parsed.error.flatten().fieldErrors },
        { status: 400 },
      )
    }

    const body = parsed.data

    // Build update data
    const updateData: Record<string, any> = {}

    if (body.name !== undefined) updateData.name = body.name
    if (body.description !== undefined) updateData.description = body.description
    if (body.canvasData !== undefined) updateData.canvasData = body.canvasData
    if (body.editableElements !== undefined) updateData.editableElements = body.editableElements
    if (body.lockedElements !== undefined) updateData.lockedElements = body.lockedElements
    if (body.status !== undefined) updateData.status = body.status
    if (body.brand !== undefined) updateData.brand = body.brand || null
    if (body.thumbnail !== undefined) updateData.thumbnail = body.thumbnail || null

    const template = await payload.update({
      collection: 'templates',
      id,
      data: updateData,
      depth: 0,
      user,
      overrideAccess: false,
    })

    return NextResponse.json(template)
  } catch (error) {
    if ((error as { status?: number })?.status === 403) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }
    console.error('Error updating template:', error)
    return NextResponse.json({ error: 'Failed to update template' }, { status: 500 })
  }
}

// DELETE /api/v1/templates/[id] - Delete a template
export async function DELETE(request: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params
    const payload = await getPayload({ config })
    const requestHeaders = await getHeaders()

    // Get user from Payload auth
    const { user } = await payload.auth({ headers: requestHeaders })

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Check role - only admins can delete
    if (!user.role || user.role !== 'admin') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    await payload.delete({
      collection: 'templates',
      id,
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error deleting template:', error)
    return NextResponse.json({ error: 'Failed to delete template' }, { status: 500 })
  }
}
