import { getPayload } from 'payload'
import { headers as getHeaders } from 'next/headers'
import { NextResponse } from 'next/server'
import config from '@/payload.config'

/**
 * Import collections data from JSON
 * Admin-only endpoint for data migration
 */
export async function POST(request: Request) {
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

    // Parse request body
    const body = await request.json()
    
    // Validate import data structure
    if (!body.data || typeof body.data !== 'object') {
      return NextResponse.json(
        { error: 'Invalid import format. Expected { data: { ... } }' },
        { status: 400 }
      )
    }

    // Get import options
    const { searchParams } = new URL(request.url)
    const mode = searchParams.get('mode') || 'create' // 'create' | 'update' | 'upsert'
    const skipExisting = searchParams.get('skipExisting') === 'true'

    // Define collections import order (dependencies first)
    const importOrder = [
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

    const results: Record<string, any> = {
      metadata: {
        importedAt: new Date().toISOString(),
        mode,
        skipExisting,
      },
      collections: {},
      summary: {
        total: 0,
        created: 0,
        updated: 0,
        skipped: 0,
        errors: 0,
      },
    }

    // Import each collection
    for (const collectionSlug of importOrder) {
      // Skip if collection not in import data
      if (!body.data[collectionSlug]) {
        console.log(`Skipping ${collectionSlug} - not in import data`)
        continue
      }

      const docs = body.data[collectionSlug]
      
      // Skip if error object
      if (docs.error) {
        console.log(`Skipping ${collectionSlug} - error in export data`)
        results.collections[collectionSlug] = { error: docs.error, skipped: true }
        continue
      }

      console.log(`Importing ${collectionSlug}: ${docs.length} documents`)
      
      const collectionResults = {
        total: docs.length,
        created: 0,
        updated: 0,
        skipped: 0,
        errors: [] as string[],
      }

      for (const doc of docs) {
        try {
          // Remove internal fields that shouldn't be imported
          const { id, createdAt, updatedAt, ...cleanDoc } = doc
          
          // Map relationship IDs (keep as-is, they will resolve if exist)
          const docToImport = cleanDoc

          if (mode === 'upsert' || mode === 'update') {
            // Try to find existing document by ID
            try {
              const existing = await payload.findByID({
                collection: collectionSlug as any,
                id: id as string,
              })

              if (existing) {
                if (mode === 'update' || mode === 'upsert') {
                  // Update existing document
                  await payload.update({
                    collection: collectionSlug as any,
                    id: id as string,
                    data: docToImport,
                  })
                  collectionResults.updated++
                  results.summary.updated++
                } else if (skipExisting) {
                  collectionResults.skipped++
                  results.summary.skipped++
                }
              } else if (mode === 'upsert') {
                // Create if doesn't exist (in upsert mode)
                await payload.create({
                  collection: collectionSlug as any,
                  data: { ...docToImport, id },
                })
                collectionResults.created++
                results.summary.created++
              }
            } catch (findError) {
              // Document doesn't exist, create it if in upsert mode
              if (mode === 'upsert') {
                await payload.create({
                  collection: collectionSlug as any,
                  data: { ...docToImport, id },
                })
                collectionResults.created++
                results.summary.created++
              }
            }
          } else {
            // Create mode - always create new
            if (skipExisting) {
              // Check if document exists first
              try {
                await payload.findByID({
                  collection: collectionSlug as any,
                  id: id as string,
                })
                // Exists, skip it
                collectionResults.skipped++
                results.summary.skipped++
                continue
              } catch {
                // Doesn't exist, proceed to create
              }
            }

            // Create new document
            await payload.create({
              collection: collectionSlug as any,
              data: docToImport,
            })
            collectionResults.created++
            results.summary.created++
          }

          results.summary.total++
        } catch (error) {
          console.error(`Error importing document in ${collectionSlug}:`, error)
          const errorMsg = error instanceof Error ? error.message : 'Unknown error'
          collectionResults.errors.push(errorMsg)
          results.summary.errors++
        }
      }

      results.collections[collectionSlug] = collectionResults
      console.log(`✓ Completed ${collectionSlug}: ${collectionResults.created} created, ${collectionResults.updated} updated, ${collectionResults.skipped} skipped, ${collectionResults.errors.length} errors`)
    }

    return NextResponse.json(results)
  } catch (error) {
    console.error('Import error:', error)
    return NextResponse.json(
      { 
        error: 'Import failed', 
        details: error instanceof Error ? error.message : 'Unknown error' 
      },
      { status: 500 }
    )
  }
}
