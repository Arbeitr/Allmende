import { getPayload } from 'payload'
import { headers as getHeaders } from 'next/headers'
import { NextResponse } from 'next/server'
import config from '@/payload.config'

export async function POST(request: Request) {
  try {
    const headers = await getHeaders()
    const payload = await getPayload({ config: await config })
    
    // Check if user is authenticated
    const { user } = await payload.auth({ headers })
    if (!user) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    const body = await request.json()

    // Create user creation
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

export async function GET(request: Request) {
  try {
    const headers = await getHeaders()
    const payload = await getPayload({ config: await config })
    
    // Check if user is authenticated
    const { user } = await payload.auth({ headers })
    if (!user) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    // Get user's creations
    const creations = await payload.find({
      collection: 'user-creations',
      where: {
        createdBy: { equals: user.id },
      },
      sort: '-createdAt',
      depth: 1,
    })

    return NextResponse.json(creations)
  } catch (error) {
    console.error('Error fetching user creations:', error)
    return NextResponse.json(
      { error: 'Failed to fetch' },
      { status: 500 }
    )
  }
}
