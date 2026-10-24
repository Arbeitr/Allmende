import { test, expect, type Page } from '@playwright/test'

const BASE_URL = 'http://localhost:3000'

const BRAND_SUBPAGES = [
  '',
  'accessibility',
  'colors',
  'guidelines',
  'iconography',
  'identity',
  'imagery',
  'layouts',
  'logos',
  'moodboards',
  'typography',
  'voice',
]

type Doc = { id: number | string; slug?: string }

async function fetchDocs(page: Page, path: string): Promise<Doc[]> {
  const res = await page.request.get(`${BASE_URL}${path}`)
  if (!res.ok()) return []
  const json = (await res.json().catch(() => null)) as { docs?: Doc[] } | null
  return json?.docs ?? []
}

async function auditHeadings(page: Page): Promise<string[]> {
  const headings = await page.evaluate(() =>
    [...document.querySelectorAll('h1, h2, h3, h4, h5, h6')]
      .filter((el) => {
        const style = window.getComputedStyle(el)
        // sr-only headings are still exposed to assistive tech, only display:none/hidden are not
        return style.display !== 'none' && style.visibility !== 'hidden'
      })
      .map((el) => ({
        level: Number(el.tagName[1]),
        text: (el.textContent || '').trim().slice(0, 50),
      })),
  )

  const problems: string[] = []
  const h1Count = headings.filter((h) => h.level === 1).length
  if (h1Count !== 1) problems.push(`expected exactly one h1, found ${h1Count}`)

  let previous = 0
  for (const h of headings) {
    if (previous && h.level > previous + 1) {
      problems.push(`h${previous} -> h${h.level} at "${h.text}"`)
    }
    previous = h.level
  }
  return problems
}

test.describe('Heading structure', () => {
  test('public brand pages have one h1 and no skipped heading levels', async ({ page }) => {
    test.setTimeout(10 * 60 * 1000)

    const brands = await fetchDocs(page, '/api/brands?limit=1&depth=0')
    const brand = brands.find((b) => b.slug)
    test.skip(!brand, 'No brand available via /api/brands - nothing to audit')

    const urls = BRAND_SUBPAGES.map((p) => `/brand/${brand!.slug}${p ? `/${p}` : ''}`)

    const guidelines = await fetchDocs(
      page,
      `/api/guidelines?where[brand][equals]=${brand!.id}&limit=3&depth=0`,
    )
    for (const g of guidelines) {
      if (g.slug) urls.push(`/brand/guidelines/${g.slug}`)
    }

    const failures: string[] = []
    let audited = 0

    for (const url of urls) {
      await test.step(url, async () => {
        const response = await page.goto(`${BASE_URL}${url}`, { waitUntil: 'networkidle' })
        // Pages that need a login, redirect, or don't exist for this brand are not audited
        if (!response?.ok() || new URL(page.url()).pathname !== url) return

        audited++
        const problems = await auditHeadings(page)
        if (problems.length) failures.push(`${url}\n    ${problems.join('\n    ')}`)
      })
    }

    expect(audited, 'at least one page should have been audited').toBeGreaterThan(0)
    expect(failures, `Heading problems:\n${failures.join('\n')}`).toEqual([])
  })
})
