/**
 * Adds the fictional community garden "Grünhof" to the development database: a brand with palettes,
 * typography, logos, guidelines, templates, downloadable assets and builder components.
 */
import './load-env'
import { getPayload } from 'payload'
import config from '../src/payload.config'
import { BRAND_NAME, BRAND_SLUG } from './gruenhof/artwork'
import { seedGruenhof } from './gruenhof/brand'
import { assertSeedAllowed } from './seed-guard'

assertSeedAllowed('seed:gruenhof')

const payload = await getPayload({ config: await config })
const { totalDocs } = await payload.count({
  collection: 'brands',
  where: { slug: { equals: BRAND_SLUG } },
})

if (totalDocs > 0) {
  console.log(`⚠️  The ${BRAND_NAME} brand already exists. Skipping.`)
} else {
  const { templates } = await seedGruenhof(payload)
  console.log(`✅ Created the ${BRAND_NAME} brand with ${templates.length} templates`)
}
process.exit(0)
