import './load-env'
import { getPayload } from 'payload'
import config from '../src/payload.config'
import { collectMediaIds } from '../src/lib/hooks/syncMediaBrand'

// Fills Media.brand for unbranded media by tracing which brand documents reference it.
// Media used by several brands is reported and left untouched. Default is a dry run.
const apply = process.argv.includes('--apply')

const COLLECTIONS = [
  'logo-sets',
  'imagery-guidelines',
  'iconography-guidelines',
  'moodboards',
  'downloadable-assets',
  'typography-specs',
  'component-libraries',
  'layout-systems',
  'guidelines',
] as const

async function backfill() {
  const payload = await getPayload({ config: await config })
  const usage = new Map<string, Set<string>>()

  const brands = await payload.find({ collection: 'brands', limit: 0, depth: 0 })
  for (const brand of brands.docs) {
    const ids = new Set<number | string>()
    collectMediaIds(payload.collections.brands.config.fields, brand, ids)
    for (const id of ids) addUsage(usage, id, brand.id)
  }

  for (const slug of COLLECTIONS) {
    const fields = payload.collections[slug].config.fields
    const docs = await payload.find({ collection: slug, limit: 0, depth: 0 })
    for (const doc of docs.docs) {
      const brandId = (doc as { brand?: unknown }).brand
      if (brandId == null) continue
      const ids = new Set<number | string>()
      collectMediaIds(fields, doc, ids)
      for (const id of ids) addUsage(usage, id, brandId)
    }
  }

  const unbranded = await payload.find({
    collection: 'media',
    where: { brand: { exists: false } },
    limit: 0,
    depth: 0,
    select: { filename: true },
  })

  let updated = 0
  let conflicts = 0
  let unreferenced = 0

  for (const media of unbranded.docs) {
    const brandsUsing = usage.get(String(media.id))
    if (!brandsUsing) {
      unreferenced++
    } else if (brandsUsing.size > 1) {
      conflicts++
      console.warn(
        `⚠ media ${media.id} used by brands [${[...brandsUsing].join(', ')}] — manual review`,
      )
    } else {
      const brand = Number([...brandsUsing][0])
      if (apply) {
        await payload.update({
          collection: 'media',
          id: media.id,
          data: { brand },
          depth: 0,
          context: { skipMediaBrandSync: true },
        })
      }
      updated++
    }
  }

  console.log(
    `${apply ? 'Updated' : 'Would update'} ${updated}, conflicts ${conflicts}, unreferenced ${unreferenced}`,
  )
  if (!apply) console.log('Dry run — pass --apply to write changes.')
  process.exit(0)
}

function addUsage(map: Map<string, Set<string>>, mediaId: number | string, brandId: unknown) {
  const key = String(mediaId)
  if (!map.has(key)) map.set(key, new Set())
  map.get(key)!.add(String(brandId))
}

backfill().catch((err) => {
  console.error(err)
  process.exit(1)
})
