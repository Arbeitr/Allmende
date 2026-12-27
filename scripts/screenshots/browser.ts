/** Playwright helpers shared by the README shots and the video asset export. */
import type { Browser, BrowserContext, Locator, Page } from 'playwright'
import { FONTS } from '../gruenhof/artwork'
import { DEMO_USERS, type PipelineState } from './shared'

type User = keyof typeof DEMO_USERS
type Cookies = Awaited<ReturnType<BrowserContext['cookies']>>

// One sign-in per user and run: the auth endpoints are rate limited
const sessions = new Map<User, Cookies>()

interface Face {
  family: string
  weight: string
  data: string
}

let brandFaces: Promise<Face[]> | undefined

/** The brand fonts as binary data. Google Fonts answers non-browser clients with full TTF files. */
async function downloadBrandFonts(): Promise<Face[]> {
  const faces = await Promise.all(
    Object.values(FONTS).map(async ({ family, url }) => {
      const css = await (await fetch(url)).text()
      const sources = [...css.matchAll(/font-weight: (\d+);[^}]*?url\((https:[^)]+)\)/g)]
      if (!sources.length) throw new Error(`No font files for ${family}`)
      return Promise.all(
        sources.map(async ([, weight, source]) => ({
          family,
          weight,
          data: Buffer.from(await (await fetch(source)).arrayBuffer()).toString('base64'),
        })),
      )
    }),
  )
  return faces.flat()
}

export async function openPage(
  browser: Browser,
  state: PipelineState,
  user: User,
  { width = 1280, height = 800, scale = 2 } = {},
): Promise<Page> {
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: scale,
    locale: 'de-DE',
    timezoneId: 'Europe/Berlin',
    colorScheme: 'light',
    reducedMotion: 'reduce',
    serviceWorkers: 'block',
  })

  const session = sessions.get(user)
  if (session) {
    await context.addCookies(session)
  } else {
    const response = await context.request.post(`${state.baseUrl}/api/auth/sign-in/email`, {
      headers: { Origin: state.baseUrl },
      data: { email: DEMO_USERS[user].email, password: state.password },
    })
    if (!response.ok()) {
      throw new Error(`Sign-in of ${user} failed: ${response.status()} ${await response.text()}`)
    }
    // The app creates the matching Payload user on the first authenticated request. Do that alone:
    // the parallel auth calls of a page would race each other and one would be sent to /login.
    await context.request.get(`${state.baseUrl}/api/users/me`)
    sessions.set(user, await context.cookies())
  }
  await context.addCookies([{ name: 'NEXT_LOCALE', value: 'de', url: state.baseUrl }])

  // Canvas text is measured only once, so the brand fonts must exist before the app's first script.
  // Registering them from binary data does that; the app's own stylesheet would arrive too late.
  await context.route('https://fonts.googleapis.com/**', (route) =>
    route.fulfill({ contentType: 'text/css', body: '' }),
  )
  await context.addInitScript(
    (faces) => {
      localStorage.setItem('cookie-consent', 'acknowledged')
      for (const { family, weight, data } of faces) {
        const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0))
        document.fonts.add(new FontFace(family, bytes, { weight }))
      }
    },
    await (brandFaces ??= downloadBrandFonts()),
  )

  return context.newPage()
}

/** Wait until network, fonts and lazy images are done. */
export async function settle(page: Page) {
  await page.waitForLoadState('networkidle')
  await page.evaluate(async () => {
    const step = window.innerHeight
    for (let y = 0; y < document.body.scrollHeight; y += step) {
      window.scrollTo(0, y)
      await new Promise((resolve) => setTimeout(resolve, 50))
    }
    window.scrollTo(0, 0)
    await Promise.all(
      Array.from(document.images, (img) => {
        img.loading = 'eager'
        return img.decode().catch(() => {
          throw new Error(`Image failed to load: ${img.currentSrc || img.src}`)
        })
      }),
    )
    await document.fonts.ready
  })
  await page.addStyleTag({
    content: '*, *::before, *::after { transition: none !important; animation: none !important }',
  })
  await page.mouse.move(0, 0)
  await page.waitForTimeout(400)
}

export async function visit(page: Page, state: PipelineState, path: string) {
  const response = await page.goto(state.baseUrl + path)
  if (!response?.ok()) throw new Error(`${path} answered ${response?.status()}`)
  if (new URL(page.url()).pathname !== path) throw new Error(`${path} redirected to ${page.url()}`)
  await settle(page)
}

/** Open a template in the member editor and wait for the canvas to be drawn. */
export async function openEditor(page: Page, state: PipelineState, templateId: number) {
  await visit(page, state, `/templates/${templateId}/edit`)
  await page.waitForFunction(() => {
    const canvas = document.querySelector<HTMLCanvasElement>('canvas.lower-canvas')
    if (!canvas) return false
    const pixel = canvas.getContext('2d')!.getImageData(5, 5, 1, 1).data
    return pixel[3] > 0
  })
  await page.waitForTimeout(800)
}

/** Select the headline of the square invitation template, so the sidebar shows its controls. */
export async function selectHeadline(page: Page) {
  const box = await page.locator('canvas.upper-canvas').boundingBox()
  if (!box) throw new Error('Editor canvas not found')
  // Template coordinates of a point inside the headline of the 1080×1080 layout
  const zoom = box.width / 1080
  await page.mouse.click(box.x + 200 * zoom, box.y + 710 * zoom)
  await page.locator('aside textarea').waitFor()
  await page.mouse.move(0, 0)
}

/**
 * Screenshot a single element on a transparent background: everything else is hidden and the
 * element loses its shadow, so a video can place and shade it freely.
 */
export async function isolatedShot(page: Page, target: Locator, path: string, extraCss = '') {
  await target.scrollIntoViewIfNeeded()
  await target.evaluate((element) => {
    element.setAttribute('data-shot', '')
    for (let node = element.parentElement; node; node = node.parentElement) {
      node.setAttribute('data-shot-ancestor', '')
    }
  })
  const style = await page.addStyleTag({
    content: `
      body, body * { visibility: hidden !important }
      [data-shot], [data-shot] * { visibility: visible !important }
      html, [data-shot-ancestor] { background: transparent !important; box-shadow: none !important }
      /* Many cards have no fill of their own and would lose their text on a dark video scene */
      [data-shot] { background-color: #fff !important; box-shadow: none !important }
      ${extraCss}`,
  })
  await target.screenshot({ path, omitBackground: true })
  await style.evaluate((node) => (node as Element).remove())
  await page.evaluate(() => {
    for (const name of ['data-shot', 'data-shot-ancestor']) {
      document.querySelectorAll(`[${name}]`).forEach((node) => node.removeAttribute(name))
    }
  })
}
