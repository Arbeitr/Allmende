/**
 * Regenerates the README screenshots (docs/images/) and video assets (video-assets/).
 *
 * The app is built from a temporary copy of the checkout with its own PostgreSQL cluster and a
 * minimal environment, so no local `.env` file, database, `media/` or `.next/` is read or changed.
 *
 *   pnpm screenshots                 full run
 *   pnpm screenshots --serve         set up, then keep the app running for iterating on captures
 *   pnpm screenshots --capture FILE  capture again against a running --serve instance
 */
import { execFileSync, spawn, type ChildProcess } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import {
  closeSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  openSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium, type Browser } from 'playwright'
import sharp from 'sharp'
import type { SeededBrand } from '../gruenhof/brand'
import { openPage } from './browser'
import { captureReadmeShots, captureThumbnails } from './capture'
import { assertIgnored, exportAssets } from './export-assets'
import type { PipelineState } from './shared'

const repoDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const PORT = Number(process.env.SCREENSHOTS_PORT ?? 3100)
const baseUrl = `http://127.0.0.1:${PORT}`

function postgresBinary(name: string): string {
  const root = '/usr/lib/postgresql'
  const versions = existsSync(root) ? readdirSync(root) : []
  // 16 is what production runs
  const preferred = ['16', ...versions.sort((a, b) => Number(b) - Number(a))]
  const dir =
    process.env.PG_BIN ??
    preferred.map((v) => path.join(root, v, 'bin')).find((bin) => existsSync(bin))
  return dir ? path.join(dir, name) : name
}

async function assertPortFree() {
  await new Promise<void>((resolve, reject) => {
    const probe = createServer()
      .once('error', () => reject(new Error(`Port ${PORT} is in use; set SCREENSHOTS_PORT`)))
      .listen(PORT, '127.0.0.1', () => probe.close(() => resolve()))
  })
}

/** Photos end up in a public repository, so remove EXIF data such as the GPS position. */
async function stripPhotoMetadata() {
  const dir = path.join(repoDir, 'scripts/gruenhof/photos')
  for (const name of readdirSync(dir).filter((f) => /\.(jpe?g|png|webp)$/i.test(f))) {
    const file = path.join(dir, name)
    const input = readFileSync(file)
    const { exif, xmp, iptc } = await sharp(input).metadata()
    if (!exif && !xmp && !iptc) continue
    writeFileSync(file, await sharp(input).rotate().toBuffer())
    console.log(`  removed metadata from photos/${name}`)
  }
}

/** Copy the tracked and new files of the checkout, without anything git ignores. */
function copyCheckout(target: string) {
  const files = execFileSync('git', ['ls-files', '-coz', '--exclude-standard'], {
    cwd: repoDir,
    maxBuffer: 64 * 1024 * 1024,
  })
    .toString()
    .split('\0')
    .filter((file) => file && !path.basename(file).startsWith('.env'))

  for (const file of files) {
    const source = path.join(repoDir, file)
    if (!existsSync(source)) continue
    mkdirSync(path.dirname(path.join(target, file)), { recursive: true })
    copyFileSync(source, path.join(target, file))
  }
  symlinkSync(path.join(repoDir, 'node_modules'), path.join(target, 'node_modules'))
}

async function waitForServer(server: ChildProcess) {
  for (let attempt = 0; attempt < 120; attempt++) {
    if (server.exitCode !== null) throw new Error('The app server exited during start')
    const ok = await fetch(`${baseUrl}/api/health`).then(
      (r) => r.ok,
      () => false,
    )
    if (ok) return
    await new Promise((resolve) => setTimeout(resolve, 1000))
  }
  throw new Error('The app server did not answer in time')
}

async function applyPlatformSettings(browser: Browser, state: PipelineState) {
  const page = await openPage(browser, state, 'admin')
  const response = await page.context().request.post(`${baseUrl}/api/globals/platform-settings`, {
    headers: { Origin: baseUrl },
    data: {
      platformName: 'Allmende',
      templateBuilderEnabled: true,
      wordpressSsoEnabled: false,
      yunohostSsoEnabled: false,
    },
  })
  if (!response.ok()) throw new Error(`Platform settings: ${response.status()}`)
  await page.context().close()
}

async function capture(state: PipelineState) {
  const browser = await chromium.launch()
  try {
    console.log('▸ README screenshots')
    await captureReadmeShots(browser, state)
    console.log('▸ Video assets')
    await exportAssets(browser, state)
  } finally {
    await browser.close()
  }
}

async function main() {
  const args = process.argv.slice(2)
  if (args[0] === '--capture') {
    await capture(JSON.parse(readFileSync(args[1], 'utf8')) as PipelineState)
    return
  }

  assertIgnored(repoDir)
  await assertPortFree()
  await stripPhotoMetadata()

  const workDir = mkdtempSync(path.join(tmpdir(), 'allmende-shots-'))
  const appDir = path.join(workDir, 'app')
  const pgData = path.join(workDir, 'pg')
  const password = randomBytes(18).toString('base64url')
  let server: ChildProcess | undefined
  let databaseRunning = false

  const cleanup = () => {
    if (server?.pid && server.exitCode === null) process.kill(-server.pid)
    server = undefined
    if (databaseRunning) {
      execFileSync(postgresBinary('pg_ctl'), ['-D', pgData, '-m', 'immediate', 'stop'], {
        stdio: 'ignore',
      })
      databaseRunning = false
    }
    rmSync(workDir, { recursive: true, force: true })
  }
  for (const signal of ['SIGINT', 'SIGTERM'] as const) {
    process.once(signal, () => {
      cleanup()
      process.exit(130)
    })
  }

  const env = {
    PATH: process.env.PATH,
    HOME: process.env.HOME,
    LANG: process.env.LANG,
    NEXT_TELEMETRY_DISABLED: '1',
    // Unix socket in the private work directory: no TCP port, no password
    DATABASE_URI: `postgresql://allmende@localhost/postgres?host=${encodeURIComponent(workDir)}`,
    PAYLOAD_SECRET: randomBytes(32).toString('hex'),
    BETTER_AUTH_SECRET: randomBytes(32).toString('hex'),
    BETTER_AUTH_URL: baseUrl,
    NEXT_PUBLIC_APP_URL: baseUrl,
    DEMO_PASSWORD: password,
    NODE_ENV: 'production' as const,
    NODE_OPTIONS: '--no-deprecation --max-old-space-size=2048',
  }

  /** Run a binary of the app copy, showing its output only if it fails. */
  const run = (label: string, bin: string, binArgs: string[]) => {
    console.log(`▸ ${label}`)
    const log = path.join(workDir, 'step.log')
    const fd = openSync(log, 'w')
    try {
      execFileSync(path.join(appDir, 'node_modules/.bin', bin), binArgs, {
        cwd: appDir,
        env,
        stdio: ['ignore', fd, fd],
      })
    } catch (error) {
      console.error(readFileSync(log, 'utf8').slice(-6000))
      throw error
    } finally {
      closeSync(fd)
    }
  }

  try {
    console.log(`▸ Preparing ${workDir}`)
    copyCheckout(appDir)
    execFileSync(
      postgresBinary('initdb'),
      ['-D', pgData, '-U', 'allmende', '--auth=trust', '-E', 'UTF8'],
      { stdio: 'ignore' },
    )
    execFileSync(
      postgresBinary('pg_ctl'),
      [
        '-D',
        pgData,
        '-l',
        path.join(workDir, 'pg.log'),
        '-o',
        `-c listen_addresses='' -k ${workDir}`,
        '-w',
        'start',
      ],
      { stdio: 'ignore' },
    )
    databaseRunning = true

    run('Payload migrations', 'payload', ['migrate'])
    run('Auth migrations', 'better-auth', ['migrate', '--config', 'src/lib/auth.ts', '--yes'])
    const seedResult = path.join(workDir, 'seed.json')
    run('Demo brand', 'tsx', ['scripts/screenshots/seed-demo.ts', 'seed', seedResult])
    run('Production build (takes a few minutes)', 'next', ['build', '--webpack'])

    const serverLog = openSync(path.join(workDir, 'server.log'), 'w')
    server = spawn(
      path.join(appDir, 'node_modules/.bin/next'),
      ['start', '-H', '127.0.0.1', '-p', String(PORT)],
      { cwd: appDir, env, stdio: ['ignore', serverLog, serverLog], detached: true },
    )
    closeSync(serverLog)
    await waitForServer(server)

    const state: PipelineState = {
      ...(JSON.parse(readFileSync(seedResult, 'utf8')) as SeededBrand),
      baseUrl,
      password,
      workDir,
      repoDir,
    }

    console.log('▸ Template thumbnails')
    const thumbnails = path.join(workDir, 'thumbnails')
    const browser = await chromium.launch()
    try {
      // Saving the global revalidates a Next.js cache tag, so it has to go through the running app
      await applyPlatformSettings(browser, state)
      await captureThumbnails(browser, state, thumbnails)
    } finally {
      await browser.close()
    }
    run('Attaching thumbnails', 'tsx', [
      'scripts/screenshots/seed-demo.ts',
      'thumbnails',
      thumbnails,
    ])

    if (args[0] === '--serve') {
      const stateFile = path.join(workDir, 'state.json')
      writeFileSync(stateFile, JSON.stringify(state, null, 2), { mode: 0o600 })
      console.log(`▸ Serving ${baseUrl}; capture with: pnpm screenshots --capture ${stateFile}`)
      await new Promise(() => {})
    }

    await capture(state)
  } catch (error) {
    const serverLog = path.join(workDir, 'server.log')
    if (existsSync(serverLog)) console.error(readFileSync(serverLog, 'utf8').slice(-4000))
    throw error
  } finally {
    cleanup()
  }
}

await main()
