import { getPayload } from 'payload'
import { headers as getHeaders } from 'next/headers'
import { NextResponse } from 'next/server'
import config from '@/payload.config'

/**
 * Export all collections data as JSON
 * Admin-only endpoint for data migration
 */
export async function GET(request: Request) {
  try {
    const headers = await getHeaders()
    const payload = await getPayload({ config: await config })
    
    // Authenticate and check admin role
    const { user } = await payload.auth({ headers })
    if (!user || user.role !== 'admin') {
      return NextResponse.json(
        { error: 'Unauthorized. Admin access required.' },
        { status: 403 }
      )
    }

    // Get URL parameters for filtering
    const { searchParams } = new URL(request.url)
    const collections = searchParams.get('collections')?.split(',') || []
    const includeMedia = searchParams.get('includeMedia') !== 'false'

    // Define all collections to export (in dependency order)
    const allCollections = [
      'users',
      'media',
      'brands',
      'color-palettes',
      'typography-specs',
      'logo-sets',
      'iconography-guidelines',
      'layout-systems',
      'imagery-guidelines',
      'downloadable-assets',
      'templates',
      'guidelines',
      'user-creations',
    ]

    // Filter collections if specific ones were requested
    const collectionsToExport = collections.length > 0 
      ? allCollections.filter(c => collections.includes(c))
      : allCollections

    // Skip media if not requested
    const finalCollections = includeMedia 
      ? collectionsToExport 
      : collectionsToExport.filter(c => c !== 'media')

    // Export data from each collection
    const exportData: Record<string, any> = {
      metadata: {
        exportedAt: new Date().toISOString(),
        version: '1.0.0',
        source: 'Brand Platform',
        collections: finalCollections,
      },
      data: {},
    }

    for (const collectionSlug of finalCollections) {
      try {
        console.log(`Exporting collection: ${collectionSlug}`)
        
        // Fetch all documents with relationships populated (depth: 1)
        const result = await payload.find({
          collection: collectionSlug as any,
          limit: 10000, // Large limit to get all docs
          depth: 2, // Populate relationships
          pagination: false, // Disable pagination
        })

        exportData.data[collectionSlug] = result.docs

        console.log(`✓ Exported ${result.docs.length} documents from ${collectionSlug}`)
      } catch (error) {
        console.error(`Error exporting ${collectionSlug}:`, error)
        exportData.data[collectionSlug] = {
          error: error instanceof Error ? error.message : 'Unknown error',
        }
      }
    }

    // Generate filename with timestamp
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-').split('.')[0]
    const filename = `brand-platform-export-${timestamp}.json`

    // Return JSON file as download
    return new NextResponse(JSON.stringify(exportData, null, 2), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Content-Disposition': `attachment; filename="${filename}"`,
      },
    })
  } catch (error) {
    console.error('Export error:', error)
    return NextResponse.json(
      { 
        error: 'Export failed', 
        details: error instanceof Error ? error.message : 'Unknown error' 
      },
      { status: 500 }
    )
  }
}
