import { getPayload, Payload } from 'payload'
import config from '@/payload.config'
import { describe, it, beforeAll, afterAll, expect } from 'vitest'
import fs from 'fs/promises'
import path from 'path'

let payload: Payload
let testExportFile: string
let testBrandId: string
let testUserId: string

describe('Data Import/Export', () => {
  beforeAll(async () => {
    const payloadConfig = await config
    payload = await getPayload({ config: payloadConfig })
    
    // Create test user for auth
    try {
      const user = await payload.create({
        collection: 'users',
        data: {
          email: `test-export-${Date.now()}@example.com`,
          password: 'test123',
          role: 'admin',
        },
      })
      testUserId = user.id
    } catch (error) {
      console.error('Error creating test user:', error)
    }
  })

  afterAll(async () => {
    // Cleanup test data
    try {
      if (testBrandId) {
        await payload.delete({
          collection: 'brands',
          id: testBrandId,
        })
      }
      if (testUserId) {
        await payload.delete({
          collection: 'users',
          id: testUserId,
        })
      }
      if (testExportFile) {
        await fs.unlink(testExportFile).catch(() => {})
      }
    } catch (error) {
      console.error('Cleanup error:', error)
    }
  })

  describe('Export Functionality', () => {
    it('exports data with correct structure', async () => {
      // Create test data
      const brand = await payload.create({
        collection: 'brands',
        data: {
          name: `Test Brand Export ${Date.now()}`,
          tagline: 'Test tagline',
          description: 'Test description for export',
        },
      })
      testBrandId = brand.id

      // Export all collections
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

      const exportData: Record<string, any> = {
        metadata: {
          exportedAt: new Date().toISOString(),
          version: '1.0.0',
          source: 'Brand Platform Test',
          collections: allCollections,
        },
        data: {},
      }

      for (const collectionSlug of allCollections) {
        const result = await payload.find({
          collection: collectionSlug as any,
          limit: 10,
          depth: 2,
        })
        exportData.data[collectionSlug] = result.docs
      }

      // Validate export structure
      expect(exportData).toBeDefined()
      expect(exportData.metadata).toBeDefined()
      expect(exportData.metadata.exportedAt).toBeDefined()
      expect(exportData.metadata.version).toBe('1.0.0')
      expect(exportData.data).toBeDefined()
      expect(exportData.data.brands).toBeDefined()
      expect(Array.isArray(exportData.data.brands)).toBe(true)
      
      // Find our test brand in the export
      const exportedBrand = exportData.data.brands.find(
        (b: any) => b.id === testBrandId
      )
      expect(exportedBrand).toBeDefined()
      expect(exportedBrand.name).toContain('Test Brand Export')
    })

    it('exports specific collections when filtered', async () => {
      const specificCollections = ['brands', 'templates']

      const exportData: Record<string, any> = {
        metadata: {
          exportedAt: new Date().toISOString(),
          version: '1.0.0',
          source: 'Brand Platform Test',
          collections: specificCollections,
        },
        data: {},
      }

      for (const collectionSlug of specificCollections) {
        const result = await payload.find({
          collection: collectionSlug as any,
          limit: 10,
          depth: 2,
        })
        exportData.data[collectionSlug] = result.docs
      }

      expect(exportData.data.brands).toBeDefined()
      expect(exportData.data.templates).toBeDefined()
      expect(exportData.data.users).toBeUndefined()
    })
  })

  describe('Import Functionality', () => {
    it('imports data in create mode', async () => {
      // Create export data with a new brand
      const newBrandName = `Test Brand Import ${Date.now()}`
      const exportData = {
        metadata: {
          exportedAt: new Date().toISOString(),
          version: '1.0.0',
          source: 'Brand Platform Test',
          collections: ['brands'],
        },
        data: {
          brands: [
            {
              name: newBrandName,
              tagline: 'Import test',
              description: 'Testing import functionality',
            },
          ],
        },
      }

      // Import the data
      const brands = exportData.data.brands
      let importedBrandId: string | null = null

      for (const brandData of brands) {
        const { id, createdAt, updatedAt, ...cleanData } = brandData as any
        const created = await payload.create({
          collection: 'brands',
          data: cleanData,
        })
        importedBrandId = created.id
      }

      // Verify import
      expect(importedBrandId).toBeDefined()
      const importedBrand = await payload.findByID({
        collection: 'brands',
        id: importedBrandId as string,
      })

      expect(importedBrand).toBeDefined()
      expect(importedBrand.name).toBe(newBrandName)

      // Cleanup
      if (importedBrandId) {
        await payload.delete({
          collection: 'brands',
          id: importedBrandId,
        })
      }
    })

    it('imports data in upsert mode', async () => {
      // Create initial brand
      const brand = await payload.create({
        collection: 'brands',
        data: {
          name: `Test Brand Upsert ${Date.now()}`,
          tagline: 'Original tagline',
        },
      })

      const brandId = brand.id

      // Export data with modified brand
      const exportData = {
        metadata: {
          exportedAt: new Date().toISOString(),
          version: '1.0.0',
          source: 'Brand Platform Test',
          collections: ['brands'],
        },
        data: {
          brands: [
            {
              id: brandId,
              name: brand.name,
              tagline: 'Updated tagline via upsert',
              description: 'Added description',
            },
          ],
        },
      }

      // Import with upsert logic
      const brands = exportData.data.brands
      for (const brandData of brands) {
        const { id, createdAt, updatedAt, ...cleanData } = brandData as any
        
        try {
          // Try to find existing
          await payload.findByID({
            collection: 'brands',
            id: id as string,
          })
          
          // Update if exists
          await payload.update({
            collection: 'brands',
            id: id as string,
            data: cleanData,
          })
        } catch {
          // Create if doesn't exist
          await payload.create({
            collection: 'brands',
            data: { ...cleanData, id },
          })
        }
      }

      // Verify update
      const updatedBrand = await payload.findByID({
        collection: 'brands',
        id: brandId,
      })

      expect(updatedBrand.tagline).toBe('Updated tagline via upsert')
      expect(updatedBrand.description).toBe('Added description')

      // Cleanup
      await payload.delete({
        collection: 'brands',
        id: brandId,
      })
    })

    it('handles relationships correctly during import', async () => {
      // Create a brand first
      const brand = await payload.create({
        collection: 'brands',
        data: {
          name: `Test Brand Relations ${Date.now()}`,
          tagline: 'For relationship testing',
        },
      })

      // Create color palette with brand relationship
      const palette = await payload.create({
        collection: 'color-palettes',
        data: {
          name: `Test Palette ${Date.now()}`,
          type: 'primary',
          colors: [
            {
              name: 'Test Blue',
              hex: '#0066CC',
              usage: 'Primary actions',
            },
          ],
          brand: brand.id,
        },
      })

      // Export and re-import
      const exportData = {
        metadata: {
          exportedAt: new Date().toISOString(),
          version: '1.0.0',
          source: 'Brand Platform Test',
          collections: ['color-palettes'],
        },
        data: {
          'color-palettes': [
            {
              id: palette.id,
              name: palette.name,
              type: 'primary',
              colors: [
                {
                  name: 'Test Blue',
                  hex: '#0066CC',
                  usage: 'Primary actions',
                },
              ],
              brand: brand.id, // Keep relationship as ID
            },
          ],
        },
      }

      // Re-import with upsert
      const palettes = exportData.data['color-palettes']
      for (const paletteData of palettes) {
        const { id, createdAt, updatedAt, ...cleanData } = paletteData as any
        
        await payload.update({
          collection: 'color-palettes',
          id: id as string,
          data: cleanData,
        })
      }

      // Verify relationship maintained
      const updatedPalette = await payload.findByID({
        collection: 'color-palettes',
        id: palette.id,
        depth: 1,
      })

      expect(updatedPalette.brand).toBeDefined()
      expect(typeof updatedPalette.brand === 'object').toBe(true)
      expect((updatedPalette.brand as any).id).toBe(brand.id)

      // Cleanup
      await payload.delete({
        collection: 'color-palettes',
        id: palette.id,
      })
      await payload.delete({
        collection: 'brands',
        id: brand.id,
      })
    })
  })

  describe('Data Integrity', () => {
    it('maintains data integrity after export-import cycle', async () => {
      // Create test brand with full data
      const originalBrand = await payload.create({
        collection: 'brands',
        data: {
          name: `Test Brand Cycle ${Date.now()}`,
          tagline: 'Testing data integrity',
          description: 'Full cycle test',
          values: [
            {
              title: 'Innovation',
              description: 'We innovate',
              icon: 'lightbulb',
            },
          ],
        },
      })

      // Export
      const result = await payload.find({
        collection: 'brands',
        where: {
          id: { equals: originalBrand.id },
        },
        depth: 2,
      })

      const exportedBrand = result.docs[0]

      // Simulate import (create new with exported data)
      const { id, createdAt, updatedAt, ...cleanData } = exportedBrand as any
      const reimportedBrand = await payload.create({
        collection: 'brands',
        data: cleanData,
      })

      // Verify data integrity
      expect(reimportedBrand.name).toBe(originalBrand.name)
      expect(reimportedBrand.tagline).toBe(originalBrand.tagline)
      expect(reimportedBrand.description).toBe(originalBrand.description)
      expect(reimportedBrand.values).toBeDefined()
      expect(reimportedBrand.values.length).toBe(1)
      expect(reimportedBrand.values[0].title).toBe('Innovation')

      // Cleanup
      await payload.delete({
        collection: 'brands',
        id: originalBrand.id,
      })
      await payload.delete({
        collection: 'brands',
        id: reimportedBrand.id,
      })
    })
  })
})
