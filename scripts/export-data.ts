#!/usr/bin/env tsx
/**
 * CLI script to export all data to JSON
 * Usage: pnpm export-data
 */
import 'dotenv/config'
import { getPayload } from 'payload'
import config from '../src/payload.config'
import fs from 'fs/promises'
import path from 'path'

async function exportData() {
  console.log('🚀 Starting data export...\n')
  
  const payload = await getPayload({ config: await config })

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

  // Export data from each collection
  const exportData: Record<string, any> = {
    metadata: {
      exportedAt: new Date().toISOString(),
      version: '1.0.0',
      source: 'Brand Platform CLI',
      collections: allCollections,
    },
    data: {},
  }

  for (const collectionSlug of allCollections) {
    try {
      console.log(`📦 Exporting collection: ${collectionSlug}`)
      
      // Fetch all documents with relationships populated
      const result = await payload.find({
        collection: collectionSlug as any,
        limit: 10000,
        depth: 2,
        pagination: false,
      })

      exportData.data[collectionSlug] = result.docs

      console.log(`   ✓ Exported ${result.docs.length} documents\n`)
    } catch (error) {
      console.error(`   ✗ Error exporting ${collectionSlug}:`, error)
      exportData.data[collectionSlug] = {
        error: error instanceof Error ? error.message : 'Unknown error',
      }
    }
  }

  // Generate filename with timestamp
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-').split('.')[0]
  const filename = `brand-platform-export-${timestamp}.json`
  const outputPath = path.resolve(process.cwd(), filename)

  // Write to file
  await fs.writeFile(outputPath, JSON.stringify(exportData, null, 2), 'utf-8')

  console.log(`\n✅ Export completed successfully!`)
  console.log(`📄 File saved to: ${outputPath}`)
  console.log(`📊 Summary:`)
  
  let totalDocs = 0
  for (const [collection, docs] of Object.entries(exportData.data)) {
    if (Array.isArray(docs)) {
      totalDocs += docs.length
      console.log(`   - ${collection}: ${docs.length} documents`)
    }
  }
  
  console.log(`\n   Total: ${totalDocs} documents exported`)
  process.exit(0)
}

exportData().catch((error) => {
  console.error('❌ Export failed:', error)
  process.exit(1)
})
