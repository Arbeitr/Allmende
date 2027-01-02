import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { createElement, type ComponentProps, type ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { BrandProvider, useBrand } from '../../src/components/brand/BrandProvider'
import { OfflineIndicator } from '../../src/components/layout/OfflineIndicator'
import { CommandPalette } from '../../src/components/search/CommandPalette'
import { clearBrandCookie, setBrandCookie } from '../../src/lib/brand-cookie'

vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }))
vi.mock('next/navigation', () => {
  const searchParams = new URLSearchParams()
  return {
    useRouter: () => ({ push: vi.fn() }),
    usePathname: () => '/',
    useSearchParams: () => searchParams,
  }
})
vi.mock('@/lib/actions/brands', () => ({ clearStaleBrandCookie: vi.fn() }))

const advance = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))
const renderWithBrands = (brands: { id: number; name: string; slug: string }[], child: ReactNode) =>
  render(
    createElement(
      BrandProvider,
      { initialBrands: brands } as ComponentProps<typeof BrandProvider>,
      child,
    ),
  )

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  cleanup()
  clearBrandCookie()
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('OfflineIndicator', () => {
  it('reports the reconnect for three seconds', async () => {
    const onLine = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true)
    const setOnline = (value: boolean) =>
      act(() => {
        onLine.mockReturnValue(value)
        window.dispatchEvent(new Event(value ? 'online' : 'offline'))
      })

    const { container } = render(createElement(OfflineIndicator))
    expect(container.textContent).toBe('')

    setOnline(false)
    expect(container.textContent).toBe('Offline')

    setOnline(true)
    await advance(2999)
    expect(container.textContent).toBe('Reconnected')
    await advance(1)
    expect(container.textContent).toBe('')
  })
})

describe('BrandProvider', () => {
  it('follows brand cookie writes from elsewhere', () => {
    const Selected = () => createElement('output', null, useBrand().selectedBrandSlug ?? 'none')
    const brands = [
      { id: 1, name: 'One', slug: 'one' },
      { id: 2, name: 'Two', slug: 'two' },
    ]
    renderWithBrands(brands, createElement(Selected))

    act(() => setBrandCookie('two'))
    expect(screen.getByRole('status').textContent).toBe('two')

    act(() => clearBrandCookie())
    expect(screen.getByRole('status').textContent).toBe('none')
  })
})

describe('CommandPalette', () => {
  const doc = { id: 1, title: 'Forest green', doc: { relationTo: 'color-palettes', value: 1 } }
  const input = () => screen.getByPlaceholderText('searchPlaceholder') as HTMLInputElement
  const type = (value: string) => fireEvent.change(input(), { target: { value } })

  function openPalette(response: Promise<unknown>) {
    const fetchMock = vi.fn((_url: string, _init: RequestInit) => response)
    vi.stubGlobal('fetch', fetchMock)
    Element.prototype.scrollIntoView = vi.fn()
    renderWithBrands([{ id: 1, name: 'One', slug: 'one' }], createElement(CommandPalette))
    fireEvent.keyDown(document, { key: 'k', ctrlKey: true })
    return fetchMock
  }

  it('drops the results when the query is cleared', async () => {
    openPalette(
      Promise.resolve({ ok: true, json: () => Promise.resolve({ docs: [doc] }) }),
    )
    type('green')
    expect(screen.getByText('searching')).toBeTruthy()
    await advance(250)
    expect(document.body.textContent).toContain(doc.title)

    fireEvent.click(screen.getByRole('button', { name: 'clear' }))
    type('blue')
    expect(screen.getByText('searching')).toBeTruthy()
    expect(document.body.textContent).not.toContain(doc.title)
  })

  it('aborts the running request when the query is cleared', async () => {
    const fetchMock = openPalette(new Promise(() => {}))
    type('green')
    await advance(250)
    const { signal } = fetchMock.mock.calls[0][1]
    expect(signal?.aborted).toBe(false)

    type('')
    expect(signal?.aborted).toBe(true)
  })
})
