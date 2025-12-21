#!/usr/bin/env tsx
/**
 * CLI script to import data from JSON
 * Usage: pnpm import-data <file.json>
 */
import 'dotenv/config'
import { getPayload } from 'payload'
import config from '../src/payload.config'
import fs from 'fs/promises'
import path from 'path'

async function importData() {
  console.log('🚀 Starting data import...\n')

  // Get file path from command line args
  const filePath = process.argv[2]
  
  if (!filePath) {
    console.error('❌ Error: Please provide a file path')
    console.log('Usage: pnpm import-data <file.json>')
    process.exit(1)
  }

  const absolutePath = path.resolve(process.cwd(), filePath)
  
  // Check if file exists
  try {
    await fs.access(absolutePath)
  } catch {
    console.error(`❌ Error: File not found: ${absolutePath}`)
    process.exit(1)
  }

  // Read and parse JSON file
  console.log(`📖 Reading file: ${absolutePath}\n`)
  const fileContent = await fs.readFile(absolutePath, 'utf-8')
  let importData: any
  
  try {
    importData = JSON.parse(fileContent)
  } catch (error) {
    console.error('❌ Error: Invalid JSON file')
    process.exit(1)
  }

  // Validate structure
  if (!importData.data || typeof importData.data !== 'object') {
    console.error('❌ Error: Invalid import format. Expected { data: { ... } }')
    process.exit(1)
  }

  const payload = await getPayload({ config: await config })

  // Get import mode from args
  const mode = process.argv[3] || 'create' // 'create' | 'update' | 'upsert'
  const skipExisting = process.argv.includes('--skip-existing')

  console.log(`Import mode: ${mode}`)
  console.log(`Skip existing: ${skipExisting}\n`)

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
      sourceFile: absolutePath,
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
    if (!importData.data[collectionSlug]) {
      continue
    }

    const docs = importData.data[collectionSlug]
    
    if (docs.error) {
      console.log(`⚠️  Skipping ${collectionSlug} - error in export data\n`)
      results.collections[collectionSlug] = { error: docs.error, skipped: true }
      continue
    }

    console.log(`📦 Importing ${collectionSlug}: ${docs.length} documents`)
    
    const collectionResults = {
      total: docs.length,
      created: 0,
      updated: 0,
      skipped: 0,
      errors: [] as string[],
    }

    for (const doc of docs) {
      try {
        const { id, createdAt, updatedAt, ...cleanDoc } = doc
        const docToImport = cleanDoc

        if (mode === 'upsert' || mode === 'update') {
          try {
            const existing = await payload.findByID({
              collection: collectionSlug as any,
              id: id as string,
            })

            if (existing) {
              if (mode === 'update' || mode === 'upsert') {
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
              await payload.create({
                collection: collectionSlug as any,
                data: { ...docToImport, id },
              })
              collectionResults.created++
              results.summary.created++
            }
          } catch (findError) {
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
          if (skipExisting) {
            try {
              await payload.findByID({
                collection: collectionSlug as any,
                id: id as string,
              })
              collectionResults.skipped++
              results.summary.skipped++
              continue
            } catch {
              // Doesn't exist, proceed to create
            }
          }

          await payload.create({
            collection: collectionSlug as any,
            data: docToImport,
          })
          collectionResults.created++
          results.summary.created++
        }

        results.summary.total++
      } catch (error) {
        const errorMsg = error instanceof Error ? error.message : 'Unknown error'
        collectionResults.errors.push(errorMsg)
        results.summary.errors++
      }
    }

    results.collections[collectionSlug] = collectionResults
    console.log(`   ✓ ${collectionResults.created} created, ${collectionResults.updated} updated, ${collectionResults.skipped} skipped, ${collectionResults.errors.length} errors\n`)
  }

  console.log('✅ Import completed!')
  console.log('📊 Summary:')
  console.log(`   Total processed: ${results.summary.total}`)
  console.log(`   Created: ${results.summary.created}`)
  console.log(`   Updated: ${results.summary.updated}`)
  console.log(`   Skipped: ${results.summary.skipped}`)
  console.log(`   Errors: ${results.summary.errors}`)

  process.exit(0)
}

importData().catch((error) => {
  console.error('❌ Import failed:', error)
  process.exit(1)
})
