/**
 * Assets for a product video. They are written to the gitignored `video-assets/` directory only.
 */
import { execFileSync } from 'node:child_process'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import type { Browser, Page } from 'playwright'
import sharp from 'sharp'
import { BRAND_NAME, BRAND_SLUG, LOGOS } from '../gruenhof/artwork'
import { isolatedShot, openEditor, openPage, selectHeadline, visit } from './browser'
import { editorTemplate } from './capture'
import type { PipelineState } from './shared'

interface Asset {
  path: string
  category: 'color' | 'logo' | 'type' | 'ui' | 'screen' | 'brand'
  label: string
  width?: number
  height?: number
}

const slug = (value: string) =>
  value
    .toLowerCase()
    .replace(/[äöüß]/g, (c) => ({ ä: 'ae', ö: 'oe', ü: 'ue', ß: 'ss' })[c]!)
    // Split other accented letters, so "é" becomes "e" instead of a separator
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

export function assertIgnored(repoDir: string) {
  try {
    execFileSync('git', ['check-ignore', '-q', 'video-assets/'], { cwd: repoDir })
  } catch {
    throw new Error('video-assets/ is not ignored by git; refusing to export video assets')
  }
}

export async function exportAssets(browser: Browser, state: PipelineState) {
  assertIgnored(state.repoDir)
  const root = path.join(state.repoDir, 'video-assets')
  for (const name of ['colors', 'logos', 'type', 'ui', 'screens']) {
    rmSync(path.join(root, name), { recursive: true, force: true })
    mkdirSync(path.join(root, name), { recursive: true })
  }

  const assets: Asset[] = []
  const add = async (file: string, category: Asset['category'], label: string) => {
    const { width, height } = file.endsWith('.png')
      ? await sharp(path.join(root, file)).metadata()
      : { width: undefined, height: undefined }
    assets.push({ path: file, category, label, width, height })
  }
  const shoot = async (
    page: Page,
    selector: string,
    index: number,
    file: string,
    category: Asset['category'],
    label: string,
    extraCss?: string,
  ) => {
    await isolatedShot(page, page.locator(selector).nth(index), path.join(root, file), extraCss)
    await add(file, category, label)
  }

  // Logos: vector source plus a transparent raster of each variant
  for (const logo of LOGOS) {
    const source = 'transparent' in logo ? logo.transparent : logo.svg
    writeFileSync(path.join(root, `logos/${logo.key}.svg`), source)
    await add(`logos/${logo.key}.svg`, 'logo', logo.name)
    await sharp(Buffer.from(source), { density: 576 })
      .resize({ width: 2400 })
      .png()
      .toFile(path.join(root, `logos/${logo.key}.png`))
    await add(`logos/${logo.key}.png`, 'logo', logo.name)
  }

  // Single elements, at four times the CSS size so they stay sharp up close in a 4K frame
  const elements = await openPage(browser, state, 'viewer', { scale: 4 })

  await visit(elements, state, `/brand/${BRAND_SLUG}/colors`)
  const swatches = elements.locator('div[id^="color-"]')
  for (let i = 0; i < (await swatches.count()); i++) {
    const name = (await swatches.nth(i).locator('p').first().innerText()).trim()
    await shoot(elements, 'div[id^="color-"]', i, `colors/${slug(name)}.png`, 'color', name)
  }

  await visit(elements, state, `/brand/${BRAND_SLUG}/typography`)
  const specimens = 'section:has(h2)'
  for (let i = 0; i < (await elements.locator(specimens).count()); i++) {
    const family = (await elements.locator(specimens).nth(i).locator('h2').innerText()).trim()
    await shoot(
      elements,
      specimens,
      i,
      `type/${slug(family)}.png`,
      'type',
      family,
      '[data-shot] { border: 0 !important; border-radius: 16px; padding: 40px !important }',
    )
  }

  await visit(elements, state, `/brand/${BRAND_SLUG}/logos`)
  const logoCards = '[role="button"]:has(img)'
  for (let i = 0; i < (await elements.locator(logoCards).count()); i++) {
    const name = (await elements.locator(logoCards).nth(i).locator('img').getAttribute('alt'))!
    await shoot(elements, logoCards, i, `ui/logo-card-${slug(name)}.png`, 'ui', name)
  }

  await visit(elements, state, '/templates')
  const templateCards = 'div.group:has(h3):has(img)'
  for (let i = 0; i < (await elements.locator(templateCards).count()); i++) {
    const name = (await elements.locator(templateCards).nth(i).locator('h3').innerText()).trim()
    await shoot(elements, templateCards, i, `ui/template-card-${slug(name)}.png`, 'ui', name)
  }

  await openEditor(elements, state, editorTemplate(state))
  await selectHeadline(elements)
  for (const [selector, file, label] of [
    ['header:has(input)', 'editor-toolbar', 'Editor toolbar'],
    ['.canvas-container >> xpath=..', 'editor-canvas', 'Editor canvas'],
    ['aside', 'editor-sidebar', 'Editor sidebar'],
  ]) {
    await shoot(elements, selector, 0, `ui/${file}.png`, 'ui', label)
  }
  await elements.context().close()

  // Full screens, 3840×2160
  const screens = await openPage(browser, state, 'viewer', { width: 1920, height: 1080 })
  for (const [name, route, label] of [
    ['template-editor', '', 'Template editor'],
    ['brand-hub', `/brand/${BRAND_SLUG}`, 'Brand hub'],
    ['logo-library', `/brand/${BRAND_SLUG}/logos`, 'Logo library'],
    ['template-gallery', '/templates', 'Template gallery'],
    ['colors', `/brand/${BRAND_SLUG}/colors`, 'Colors'],
    ['typography', `/brand/${BRAND_SLUG}/typography`, 'Typography'],
  ]) {
    if (route) {
      await visit(screens, state, route)
    } else {
      await openEditor(screens, state, editorTemplate(state))
      await selectHeadline(screens)
      await screens.waitForTimeout(300)
    }
    await screens.screenshot({ path: path.join(root, `screens/${name}.png`) })
    await add(`screens/${name}.png`, 'screen', label)
  }
  await screens.context().close()

  // The app's own brand export, and the tokens the video needs
  const admin = await openPage(browser, state, 'admin')
  const get = async (url: string) => {
    const response = await admin.context().request.get(state.baseUrl + url)
    if (!response.ok()) throw new Error(`${url} answered ${response.status()}`)
    return response
  }
  writeFileSync(
    path.join(root, 'brand-export.zip'),
    await (await get(`/api/brands/${state.brandId}/export`)).body(),
  )
  await add('brand-export.zip', 'brand', 'Brand export of the app')

  const palettes = (await (await get('/api/color-palettes?limit=50&depth=0&sort=createdAt')).json())
    .docs as { name: string; colors: { name: string; hex: string }[] }[]
  const fonts = (await (await get('/api/typography-specs?limit=50&depth=0&sort=createdAt')).json())
    .docs as { category: string; fontFamily: string; googleFontUrl?: string }[]
  await admin.context().close()

  writeFileSync(
    path.join(root, 'manifest.json'),
    JSON.stringify(
      {
        brand: BRAND_NAME,
        colors: palettes.flatMap((p) =>
          p.colors.map(({ name, hex }) => ({ name, hex, palette: p.name })),
        ),
        fonts: fonts.map(({ category, fontFamily, googleFontUrl }) => ({
          role: category,
          family: fontFamily,
          googleFontUrl,
        })),
        assets,
      },
      null,
      2,
    ),
  )
  console.log(`  ${assets.length} assets in video-assets/`)
}
