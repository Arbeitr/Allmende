import './load-env'
import { readdir, rm } from 'fs/promises'
import path from 'path'
import { getPayload } from 'payload'
import config from '../src/payload.config'
import { getVariantCacheDir, sweepVariantCache } from '../src/lib/media-variants'

const dryRun = process.argv.includes('--dry-run')

async function gcMediaVariants() {
  const payload = await getPayload({ config: await config })
  const cacheDir = getVariantCacheDir()

  console.log(dryRun ? '🔍 Dry run — no deletions will be performed.\n' : '')
  console.log(`Variant cache: ${cacheDir}`)

  let cachedNames: string[]
  try {
    cachedNames = await readdir(cacheDir)
  } catch {
    console.log('Cache directory does not exist. Nothing to clean up.')
    process.exit(0)
  }

  // 1. Remove variant directories whose source media no longer exists
  const media = await payload.find({
    collection: 'media',
    limit: 0,
    depth: 0,
    pagination: false,
    select: { filename: true, sizes: true },
  })

  const known = new Set<string>()
  for (const doc of media.docs) {
    for (const name of [
      doc.filename,
      doc.sizes?.thumbnail?.filename,
      doc.sizes?.card?.filename,
      doc.sizes?.hero?.filename,
    ]) {
      if (name) known.add(name)
    }
  }

  const orphans = cachedNames.filter((name) => !known.has(name))
  console.log(`Cached files: ${cachedNames.length}, orphaned: ${orphans.length}`)
  for (const name of orphans) {
    console.log(`  - ${name}`)
    if (!dryRun) await rm(path.join(cacheDir, name), { recursive: true, force: true })
  }

  // 2. Expire unused variants and enforce MEDIA_VARIANT_CACHE_MAX_MB
  const result = await sweepVariantCache({ dryRun })
  const mb = (bytes: number) => (bytes / 1024 / 1024).toFixed(1)
  console.log(
    `Sweep: ${result.removedFiles} variant(s), ${mb(result.removedBytes)} MB ${dryRun ? 'would be ' : ''}removed; ${mb(result.remainingBytes)} MB remaining`,
  )

  if (dryRun) console.log('\nRe-run without --dry-run to delete.')
  process.exit(0)
}

gcMediaVariants().catch((error) => {
  console.error('GC failed:', error)
  process.exit(1)
})
