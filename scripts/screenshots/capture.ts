/** Template thumbnails for the gallery, and the framed README screenshots. */
import { mkdirSync, statSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import type { Browser } from 'playwright'
import sharp from 'sharp'
import { BRAND_SLUG, COLORS } from '../gruenhof/artwork'
import { openEditor, openPage, selectHeadline, visit } from './browser'
import type { PipelineState } from './shared'

const MAX_BYTES = 200 * 1024

/** Thumbnails come from the real editor canvas, so they match what a member sees. */
export async function captureThumbnails(browser: Browser, state: PipelineState, outDir: string) {
  mkdirSync(outDir, { recursive: true })
  const page = await openPage(browser, state, 'viewer', { width: 1600, height: 1200 })

  for (const template of state.templates) {
    await openEditor(page, state, template.id)
    const dataUrl = await page
      .locator('canvas.lower-canvas')
      .evaluate((canvas) => (canvas as HTMLCanvasElement).toDataURL('image/png'))
    await sharp(Buffer.from(dataUrl.split(',')[1], 'base64'))
      .resize(1200, 1200, { fit: 'inside', withoutEnlargement: true })
      .png()
      .toFile(path.join(outDir, `${template.id}.png`))
  }
  await page.context().close()
}

export const README_SHOTS = [
  {
    file: 'allmende-template-editor',
    headline: 'Anyone can create on-brand',
    subline: 'Members edit what designers unlocked. Everything else stays put.',
    route: (state: PipelineState) => `/templates/${editorTemplate(state)}/edit`,
  },
  {
    file: 'allmende-brand-hub',
    headline: 'Your whole brand in one place',
    subline: 'Logos, colors, type and guidelines, on your own server.',
    route: () => `/brand/${BRAND_SLUG}`,
    // Start at the tiles, which show every part of the brand at once
    viewport: { width: 1440, height: 900 },
    scrollTo: '#shortcuts',
  },
  {
    file: 'allmende-logo-library',
    headline: 'The right logo, every time',
    subline: 'Every variant, ready to download.',
    route: () => `/brand/${BRAND_SLUG}/logos`,
  },
  {
    file: 'allmende-template-gallery',
    headline: 'Start from a template, not a blank page',
    subline: 'Posts, posters and signs that already look like you.',
    route: () => '/templates',
  },
] as const

export function editorTemplate(state: PipelineState): number {
  const template = state.templates.find((t) => t.name === 'Erntefest-Einladung')
  if (!template) throw new Error('Editor template missing from the seed')
  return template.id
}

const frameHtml = (shot: (typeof README_SHOTS)[number], screen: Buffer, address: string) => `
<!doctype html>
<html><head>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,600&family=Inter:wght@400;500&display=block">
<style>
  * { margin: 0; box-sizing: border-box }
  body {
    width: 1440px; height: 1080px; overflow: hidden; display: flex; flex-direction: column;
    align-items: center; font-family: Inter, sans-serif; color: ${COLORS.kreide};
    background: radial-gradient(120% 90% at 50% 0%, #26382b 0%, #101712 70%);
  }
  h1 { font: 600 58px/1.1 Fraunces, serif; margin-top: 46px; letter-spacing: -0.01em }
  p { font-size: 24px; margin-top: 12px; color: #c9d3c6 }
  .window {
    width: 1280px; margin-top: 36px; border-radius: 16px; overflow: hidden; background: #fff;
    box-shadow: 0 30px 80px rgb(0 0 0 / .55), 0 0 0 1px rgb(255 255 255 / .12);
  }
  .bar { height: 44px; display: flex; align-items: center; gap: 8px; padding: 0 18px; background: #e8e8e6 }
  .bar i { width: 12px; height: 12px; border-radius: 50%; background: #bbbbb6 }
  .bar span {
    margin: 0 auto; transform: translateX(-30px); min-width: 420px; text-align: center;
    padding: 5px 16px; border-radius: 8px; background: #fff; font-size: 14px; color: #4a4a47;
  }
  img { display: block; width: 1280px; height: 800px }
</style></head>
<body>
  <h1>${shot.headline}</h1>
  <p>${shot.subline}</p>
  <div class="window">
    <div class="bar"><i></i><i></i><i></i><span>${address}</span></div>
    <img src="data:image/png;base64,${screen.toString('base64')}" alt="">
  </div>
</body></html>`

/** Encode as WebP under the size budget, giving up quality first and pixels second. */
async function writeWebp(source: Buffer, file: string) {
  for (const width of [2880, 2400, 1920]) {
    for (const quality of [88, 80, 72, 64]) {
      const data = await sharp(source)
        .resize({ width })
        .webp({ quality, effort: 6, smartSubsample: true })
        .toBuffer()
      if (data.length < MAX_BYTES) {
        writeFileSync(file, data)
        console.log(`  ${path.basename(file)}: ${width}px, q${quality}, ${statSync(file).size} B`)
        return
      }
    }
  }
  throw new Error(`${file} does not fit into ${MAX_BYTES} bytes`)
}

export async function captureReadmeShots(browser: Browser, state: PipelineState) {
  const outDir = path.join(state.repoDir, 'docs/images')
  mkdirSync(outDir, { recursive: true })
  const app = await openPage(browser, state, 'viewer')
  const frame = await browser.newPage({
    viewport: { width: 1440, height: 1080 },
    deviceScaleFactor: 2,
  })

  for (const shot of README_SHOTS) {
    const route = shot.route(state)
    // A larger viewport is scaled down into the window; its aspect ratio stays 16:10
    await app.setViewportSize('viewport' in shot ? shot.viewport : { width: 1280, height: 800 })
    if (route.endsWith('/edit')) {
      await openEditor(app, state, editorTemplate(state))
      await selectHeadline(app)
      await app.waitForTimeout(300)
    } else {
      await visit(app, state, route)
      if ('scrollTo' in shot) {
        await app.locator(shot.scrollTo).evaluate((element) => element.scrollIntoView())
        await app.waitForTimeout(300)
      }
    }
    const screen = await app.screenshot()

    await frame.setContent(frameHtml(shot, screen, `allmende.example${route}`), {
      waitUntil: 'networkidle',
    })
    await frame.evaluate(() => document.fonts.ready)
    await writeWebp(await frame.screenshot(), path.join(outDir, `${shot.file}.webp`))
  }

  await frame.close()
  await app.context().close()
}
