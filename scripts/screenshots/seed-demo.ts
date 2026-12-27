/**
 * Fills the throwaway database of the screenshot pipeline with the demo brand and its users.
 * Runs inside the staging copy created by `run.ts`; never run it against a real database.
 *
 *   seed-demo.ts seed <result.json>
 *   seed-demo.ts thumbnails <dir with <templateId>.png>
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { getPayload } from 'payload'
import config from '../../src/payload.config'
import { auth } from '../../src/lib/auth'
import { seedGruenhof } from '../gruenhof/brand'
import { DEMO_USERS } from './shared'

async function createUsers() {
  const ctx = await auth.$context
  const password = process.env.DEMO_PASSWORD
  if (!password) throw new Error('DEMO_PASSWORD is required')

  // The public sign-up endpoint is invite-only, so go through the adapter
  for (const { email, name, role } of Object.values(DEMO_USERS)) {
    const user = await ctx.internalAdapter.createUser(
      { email, name, role, emailVerified: true },
      { method: 'admin' },
    )
    await ctx.internalAdapter.linkAccount({
      userId: user.id,
      accountId: user.id,
      providerId: 'credential',
      password: await ctx.password.hash(password),
    })
  }
}

async function seed(resultFile: string) {
  const payload = await getPayload({ config: await config })
  if ((await payload.count({ collection: 'brands' })).totalDocs > 0) {
    throw new Error('The database already has brands; the demo seed expects an empty database')
  }

  await createUsers()
  writeFileSync(resultFile, JSON.stringify(await seedGruenhof(payload), null, 2))
}

async function attachThumbnails(dir: string) {
  const payload = await getPayload({ config: await config })
  const { docs } = await payload.find({ collection: 'templates', limit: 100, depth: 0 })

  for (const template of docs) {
    const file = path.join(dir, `${template.id}.png`)
    if (!existsSync(file)) throw new Error(`Missing thumbnail for template ${template.name}`)
    const data = readFileSync(file)
    const media = await payload.create({
      collection: 'media',
      data: { alt: template.name, folder: 'thumbnails', brand: template.brand as number },
      file: { data, name: `${template.id}.png`, mimetype: 'image/png', size: data.length },
    })
    await payload.update({
      collection: 'templates',
      id: template.id,
      data: { thumbnail: media.id },
    })
  }
}

const [mode, target] = process.argv.slice(2)
if (mode === 'seed' && target) await seed(target)
else if (mode === 'thumbnails' && target) await attachThumbnails(target)
else throw new Error('Usage: seed-demo.ts seed <result.json> | thumbnails <dir>')
process.exit(0)
