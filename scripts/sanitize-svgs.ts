import './load-env'
import { readFile, writeFile } from 'fs/promises'
import path from 'path'
import { getPayload } from 'payload'
import config from '../src/payload.config'
import { sanitizeSvg } from '../src/lib/svg-sanitize'

const dryRun = process.argv.includes('--dry-run')

async function sanitizeSvgs() {
  const payload = await getPayload({ config: await config })
  const mediaDir = path.resolve(process.cwd(), 'media')

  console.log(dryRun ? '🔍 Dry run — no files will be changed.\n' : '')

  const media = await payload.find({
    collection: 'media',
    limit: 0,
    pagination: false,
    depth: 0,
    where: {
      or: [{ mimeType: { equals: 'image/svg+xml' } }, { filename: { like: '.svg' } }],
    },
    select: { filename: true, filesize: true },
  })

  let changed = 0
  let failed = 0
  for (const doc of media.docs) {
    if (!doc.filename) continue
    const filePath = path.join(mediaDir, doc.filename)
    try {
      const original = await readFile(filePath)
      const clean = sanitizeSvg(original)
      if (clean.equals(original)) continue
      changed++
      console.log(`  - ${doc.filename} (${original.length} → ${clean.length} bytes)`)
      if (dryRun) continue
      await writeFile(filePath, clean)
      await payload.update({
        collection: 'media',
        id: doc.id,
        data: { filesize: clean.length },
        depth: 0,
        overrideAccess: true,
      })
    } catch (error) {
      failed++
      console.warn(`  ! ${doc.filename}: ${error instanceof Error ? error.message : error}`)
    }
  }

  console.log(
    `\nChecked ${media.docs.length} SVG(s): ${changed} ${dryRun ? 'would be ' : ''}changed, ${failed} failed.`,
  )
  if (dryRun && changed > 0) console.log('Re-run without --dry-run to apply.')
  process.exit(failed > 0 ? 1 : 0)
}

sanitizeSvgs().catch((error) => {
  console.error('SVG sanitization failed:', error)
  process.exit(1)
})
