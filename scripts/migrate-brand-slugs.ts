/**
 * Migration script to generate slugs for existing brands
 * Run with: pnpm tsx scripts/migrate-brand-slugs.ts
 */

import 'dotenv/config'
import { getPayload } from 'payload'
import config from '../src/payload.config'

function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[äöüß]/g, (char) => {
      const map: Record<string, string> = { ä: 'ae', ö: 'oe', ü: 'ue', ß: 'ss' }
      return map[char] || char
    })
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

async function migrateBrandSlugs() {
  console.log('🚀 Starting brand slug migration...')

  const payload = await getPayload({ config: await config })

  // Fetch all brands without a slug
  const brands = await payload.find({
    collection: 'brands',
    limit: 1000,
    where: {
      or: [
        { slug: { exists: false } },
        { slug: { equals: '' } },
        { slug: { equals: null } },
      ],
    },
  })

  console.log(`📦 Found ${brands.docs.length} brands without slugs`)

  // Track used slugs to handle duplicates
  const usedSlugs = new Set<string>()

  // First, get all existing slugs
  const allBrands = await payload.find({
    collection: 'brands',
    limit: 1000,
    where: {
      slug: { exists: true },
    },
  })

  allBrands.docs.forEach((brand) => {
    if (brand.slug) {
      usedSlugs.add(brand.slug)
    }
  })

  let updated = 0
  let failed = 0

  for (const brand of brands.docs) {
    try {
      const baseSlug = slugify(brand.name)
      let slug = baseSlug
      let counter = 1

      // Handle duplicates by appending a number
      while (usedSlugs.has(slug)) {
        slug = `${baseSlug}-${counter}`
        counter++
      }

      usedSlugs.add(slug)

      await payload.update({
        collection: 'brands',
        id: brand.id,
        data: { slug },
      })

      console.log(`✅ Updated "${brand.name}" → slug: "${slug}"`)
      updated++
    } catch (error) {
      console.error(`❌ Failed to update "${brand.name}":`, error)
      failed++
    }
  }

  console.log('\n📊 Migration Summary:')
  console.log(`   Updated: ${updated}`)
  console.log(`   Failed: ${failed}`)
  console.log(`   Total processed: ${brands.docs.length}`)

  process.exit(0)
}

migrateBrandSlugs().catch((error) => {
  console.error('Migration failed:', error)
  process.exit(1)
})
