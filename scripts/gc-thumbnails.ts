import './load-env'
import { getPayload } from 'payload'
import config from '../src/payload.config'

const dryRun = process.argv.includes('--dry-run')

async function gcThumbnails() {
  const payload = await getPayload({ config: await config })

  const folderTags = ['thumbnails', 'creation-thumbnails']

  console.log(dryRun ? '🔍 Dry run — no deletions will be performed.\n' : '')

  // 1. Fetch all media tagged as thumbnails
  const allThumbnailMedia = await payload.find({
    collection: 'media',
    where: { folder: { in: folderTags } },
    limit: 0, // all
    depth: 0,
    select: { id: true, folder: true, filename: true },
  })

  const thumbnailMediaIds = new Set(allThumbnailMedia.docs.map((m) => m.id))
  console.log(
    `Found ${thumbnailMediaIds.size} media records with folder in [${folderTags.join(', ')}]`,
  )

  if (thumbnailMediaIds.size === 0) {
    console.log('Nothing to clean up.')
    process.exit(0)
  }

  // 2. Collect all referenced thumbnail IDs from templates
  const allTemplates = await payload.find({
    collection: 'templates',
    limit: 0,
    depth: 0,
    select: { thumbnail: true },
  })

  const referencedIds = new Set<number>()
  for (const t of allTemplates.docs) {
    const id = typeof t.thumbnail === 'object' ? t.thumbnail?.id : t.thumbnail
    if (id) referencedIds.add(id)
  }

  // 3. Collect all referenced thumbnail IDs from user creations
  const allCreations = await payload.find({
    collection: 'user-creations',
    limit: 0,
    depth: 0,
    overrideAccess: true,
    select: { thumbnail: true },
  })

  for (const c of allCreations.docs) {
    const id = typeof c.thumbnail === 'object' ? c.thumbnail?.id : c.thumbnail
    if (id) referencedIds.add(id)
  }

  console.log(`Found ${referencedIds.size} thumbnail IDs referenced by templates/creations`)

  // 4. Find orphans
  const orphanIds = [...thumbnailMediaIds].filter((id) => !referencedIds.has(id))
  console.log(`Orphaned thumbnail media: ${orphanIds.length}`)

  if (orphanIds.length === 0) {
    console.log('No orphans found.')
    process.exit(0)
  }

  if (dryRun) {
    console.log('\nOrphaned media IDs that would be deleted:')
    for (const id of orphanIds) {
      const media = allThumbnailMedia.docs.find((m) => m.id === id)
      console.log(`  - ID ${id} (${media?.filename || 'unknown'}, folder: ${media?.folder})`)
    }
    console.log(`\nRe-run without --dry-run to delete.`)
    process.exit(0)
  }

  // 5. Delete orphans
  let deleted = 0
  let errors = 0
  for (const id of orphanIds) {
    try {
      await payload.delete({ collection: 'media', id })
      deleted++
    } catch (error) {
      errors++
      console.error(`  Failed to delete media ID ${id}:`, error)
    }
  }

  console.log(`\nDeleted: ${deleted}, Errors: ${errors}`)
  process.exit(0)
}

gcThumbnails().catch((error) => {
  console.error('GC failed:', error)
  process.exit(1)
})
