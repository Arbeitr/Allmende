import { getPayload } from 'payload'
import { headers as getHeaders } from 'next/headers'
import { NextResponse } from 'next/server'
import config from '@/payload.config'

/**
 * Fields to exclude in metadata-only mode (large data fields)
 */
const METADATA_EXCLUDE_FIELDS: Record<string, string[]> = {
  templates: ['canvasData', 'canvasDataJSON'],
  'user-creations': ['canvasData', 'canvasDataJSON'],
  guidelines: ['content', 'sections'],
  brands: ['brandStory'],
}

/**
 * Export all collections data as JSON
 * Admin-only endpoint for data migration
 * 
 * Query params:
 * - collections: comma-separated list of collections to export
 * - includeMedia: 'false' to exclude media collection (default: true)
 * - mode: 'full' (default) or 'metadata' (excludes large data fields)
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
    const exportMode = searchParams.get('mode') || 'full' // 'full' | 'metadata'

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
    const exportData: Record<string, unknown> = {
      metadata: {
        exportedAt: new Date().toISOString(),
        version: '1.0.0',
        source: 'Brand Platform',
        collections: finalCollections,
        mode: exportMode,
      },
      data: {} as Record<string, unknown>,
    }

    for (const collectionSlug of finalCollections) {
      try {
        console.log(`Exporting collection: ${collectionSlug} (mode: ${exportMode})`)
        
        // Fetch all documents with relationships populated
        const result = await payload.find({
          collection: collectionSlug as 'users',
          limit: 10000, // Large limit to get all docs
          depth: 2, // Populate relationships
          pagination: false, // Disable pagination
        })

        // In metadata mode, strip large fields
        let docs = result.docs
        if (exportMode === 'metadata') {
          const excludeFields = METADATA_EXCLUDE_FIELDS[collectionSlug] || []
          if (excludeFields.length > 0) {
            docs = docs.map((doc) => {
              const filtered = { ...doc } as Record<string, unknown>
              for (const field of excludeFields) {
                if (field in filtered) {
                  // Replace with placeholder to indicate data was excluded
                  filtered[field] = '[EXCLUDED_IN_METADATA_MODE]'
                }
              }
              return filtered
            })
          }
        }

        (exportData.data as Record<string, unknown>)[collectionSlug] = docs

        (exportData.data as Record<string, unknown>)[collectionSlug] = docs

        console.log(`✓ Exported ${result.docs.length} documents from ${collectionSlug}`)
      } catch (error) {
        console.error(`Error exporting ${collectionSlug}:`, error)
        ;(exportData.data as Record<string, unknown>)[collectionSlug] = {
          error: error instanceof Error ? error.message : 'Unknown error',
        }
      }
    }

    // Generate filename with timestamp
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-').split('.')[0]
    const modeLabel = exportMode === 'metadata' ? '-metadata' : ''
    const filename = `brand-platform-export${modeLabel}-${timestamp}.json`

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
