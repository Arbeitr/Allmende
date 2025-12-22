import { getPayload } from 'payload'
import { headers as getHeaders } from 'next/headers'
import config from '@/payload.config'

/**
 * SSE Import endpoint with transaction safety and progress streaming
 * 
 * This endpoint streams progress updates via Server-Sent Events while
 * importing data within a database transaction for atomicity.
 * 
 * On error, the entire import is rolled back.
 */
export async function POST(request: Request) {
  const encoder = new TextEncoder()
  
  // Helper to send SSE event
  const sendEvent = (controller: ReadableStreamDefaultController, type: string, data: unknown) => {
    const event = `data: ${JSON.stringify({ type, ...data as object })}\n\n`
    controller.enqueue(encoder.encode(event))
  }

  const stream = new ReadableStream({
    async start(controller) {
      let transactionID: string | number | null | undefined
      let payload: Awaited<ReturnType<typeof getPayload>> | undefined
      
      try {
        const headers = await getHeaders()
        payload = await getPayload({ config: await config })
        
        // Authenticate and check admin role
        const { user } = await payload.auth({ headers })
        if (!user || user.role !== 'admin') {
          sendEvent(controller, 'error', { 
            message: 'Unauthorized. Admin access required.',
            fatal: true 
          })
          controller.close()
          return
        }

        // Parse request body
        let body: { data?: Record<string, unknown[]>; metadata?: unknown }
        try {
          body = await request.json()
        } catch {
          sendEvent(controller, 'error', { 
            message: 'Invalid JSON in request body',
            fatal: true 
          })
          controller.close()
          return
        }
        
        // Validate import data structure
        if (!body.data || typeof body.data !== 'object') {
          sendEvent(controller, 'error', { 
            message: 'Invalid import format. Expected { data: { ... } }',
            fatal: true 
          })
          controller.close()
          return
        }

        // Get import options
        const { searchParams } = new URL(request.url)
        const mode = searchParams.get('mode') || 'create'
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

        // Calculate total documents for progress
        let totalDocs = 0
        const collectionsToImport: string[] = []
        for (const slug of importOrder) {
          const docs = body.data[slug]
          if (docs && Array.isArray(docs)) {
            totalDocs += docs.length
            collectionsToImport.push(slug)
          }
        }

        // Send start event
        sendEvent(controller, 'start', {
          totalCollections: collectionsToImport.length,
          totalDocuments: totalDocs,
          collections: collectionsToImport,
          mode,
          skipExisting,
        })

        // Start database transaction for atomicity
        transactionID = await payload.db.beginTransaction()
        
        const results = {
          metadata: {
            importedAt: new Date().toISOString(),
            mode,
            skipExisting,
          },
          collections: {} as Record<string, {
            total: number
            created: number
            updated: number
            skipped: number
            errors: Array<{ documentId?: string; documentName?: string; message: string }>
          }>,
          summary: {
            total: 0,
            created: 0,
            updated: 0,
            skipped: 0,
            errors: 0,
          },
        }

        let processedDocs = 0

        // Import each collection
        for (const collectionSlug of importOrder) {
          const docs = body.data[collectionSlug]
          
          // Skip if collection not in import data
          if (!docs || !Array.isArray(docs)) {
            continue
          }

          sendEvent(controller, 'collection-start', {
            collection: collectionSlug,
            documentCount: docs.length,
          })

          const collectionResults = {
            total: docs.length,
            created: 0,
            updated: 0,
            skipped: 0,
            errors: [] as Array<{ documentId?: string; documentName?: string; message: string }>,
          }

          for (let i = 0; i < docs.length; i++) {
            const doc = docs[i] as Record<string, unknown>
            processedDocs++
            
            try {
              // Remove internal fields that shouldn't be imported
              const { id, createdAt, updatedAt, ...cleanDoc } = doc
              const docToImport = cleanDoc
              const docName = (doc.name || doc.title || doc.email || id) as string

              if (mode === 'upsert' || mode === 'update') {
                // Try to find existing document by ID
                let existing = null
                try {
                  existing = await payload.findByID({
                    collection: collectionSlug as 'users',
                    id: id as string,
                    req: { transactionID } as any,
                  })
                } catch {
                  // Document doesn't exist
                }

                if (existing) {
                  if (mode === 'update' || mode === 'upsert') {
                    await payload.update({
                      collection: collectionSlug as 'users',
                      id: id as string,
                      data: docToImport as any,
                      req: { transactionID } as any,
                    })
                    collectionResults.updated++
                    results.summary.updated++
                  } else if (skipExisting) {
                    collectionResults.skipped++
                    results.summary.skipped++
                  }
                } else if (mode === 'upsert') {
                  await payload.create({
                    collection: collectionSlug as 'users',
                    data: { ...docToImport, id } as any,
                    req: { transactionID } as any,
                  })
                  collectionResults.created++
                  results.summary.created++
                }
              } else {
                // Create mode
                if (skipExisting) {
                  try {
                    await payload.findByID({
                      collection: collectionSlug as 'users',
                      id: id as string,
                      req: { transactionID } as any,
                    })
                    collectionResults.skipped++
                    results.summary.skipped++
                    
                    // Send progress
                    sendEvent(controller, 'progress', {
                      collection: collectionSlug,
                      current: i + 1,
                      total: docs.length,
                      overallProgress: processedDocs,
                      overallTotal: totalDocs,
                      action: 'skipped',
                      documentName: docName,
                    })
                    continue
                  } catch {
                    // Doesn't exist, proceed to create
                  }
                }

                await payload.create({
                  collection: collectionSlug as 'users',
                  data: docToImport as any,
                  req: { transactionID } as any,
                })
                collectionResults.created++
                results.summary.created++
              }

              results.summary.total++

              // Send progress update every document
              sendEvent(controller, 'progress', {
                collection: collectionSlug,
                current: i + 1,
                total: docs.length,
                overallProgress: processedDocs,
                overallTotal: totalDocs,
                action: mode === 'upsert' || mode === 'update' ? 
                  (collectionResults.updated > 0 ? 'updated' : 'created') : 'created',
                documentName: docName,
              })

            } catch (error) {
              const errorMsg = error instanceof Error ? error.message : 'Unknown error'
              const docName = (doc.name || doc.title || doc.email || doc.id) as string
              
              collectionResults.errors.push({
                documentId: doc.id as string,
                documentName: docName,
                message: errorMsg,
              })
              results.summary.errors++

              // Send error event (non-fatal, continue processing)
              sendEvent(controller, 'document-error', {
                collection: collectionSlug,
                documentId: doc.id,
                documentName: docName,
                message: errorMsg,
                overallProgress: processedDocs,
                overallTotal: totalDocs,
              })
            }
          }

          results.collections[collectionSlug] = collectionResults

          // Send collection complete event
          sendEvent(controller, 'collection-complete', {
            collection: collectionSlug,
            created: collectionResults.created,
            updated: collectionResults.updated,
            skipped: collectionResults.skipped,
            errors: collectionResults.errors.length,
          })
        }

        // Commit transaction if we got here successfully
        if (transactionID) {
          await payload.db.commitTransaction(transactionID)
        }

        // Send complete event
        sendEvent(controller, 'complete', {
          success: true,
          summary: results.summary,
          collections: results.collections,
        })

      } catch (error) {
        // Rollback transaction on any error
        if (transactionID && payload) {
          try {
            await payload.db.rollbackTransaction(transactionID)
          } catch (rollbackError) {
            console.error('Failed to rollback transaction:', rollbackError)
          }
        }

        const errorMsg = error instanceof Error ? error.message : 'Unknown error'
        console.error('Import stream error:', error)

        sendEvent(controller, 'rollback', {
          success: false,
          message: `Import failed and was rolled back: ${errorMsg}`,
          error: errorMsg,
        })
      } finally {
        controller.close()
      }
    },
  })

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
    },
  })
}
