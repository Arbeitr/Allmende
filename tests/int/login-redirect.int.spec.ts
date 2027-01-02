import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { createElement } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import LoginPage from '../../src/app/(frontend)/login/LoginClient'

const mocks = vi.hoisted(() => ({
  query: '',
  session: { data: null as { user: object } | null, isPending: false },
  social: vi.fn(),
  push: vi.fn(),
  setInvitationCookie: vi.fn(),
}))

vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }))
vi.mock('next/navigation', () => {
  // Like Next.js, hand out the same router on every render
  const router = { push: mocks.push, refresh: vi.fn() }
  return {
    useRouter: () => router,
    useSearchParams: () => new URLSearchParams(mocks.query),
  }
})
vi.mock('@/lib/auth-client', () => ({
  useSession: () => mocks.session,
  signIn: { email: vi.fn() },
  twoFactor: {},
  authClient: { signIn: { social: mocks.social } },
}))
vi.mock('@/lib/actions/set-invitation-cookie', () => ({
  setInvitationCookie: mocks.setInvitationCookie,
}))

const loggedIn = { data: { user: {} }, isPending: false }
const pending = { data: null, isPending: true }
const loggedOut = { data: null, isPending: false }

const page = () => createElement(LoginPage, { yunohostSsoEnabled: true })
const title = () => screen.getByRole('heading', { level: 1 }).textContent
const settle = () => act(async () => {})

describe('login redirect states', () => {
  beforeEach(() => {
    mocks.query = ''
    mocks.session = loggedOut
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: false, json: async () => ({ requiresTwoFactor: false }) })),
    )
  })

  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
    vi.unstubAllGlobals()
  })

  it('checks the session once before showing the WordPress login form', () => {
    mocks.query = 'redirect=wordpress'
    mocks.session = pending
    const view = render(page())
    expect(title()).toBe('checkingAuth')

    mocks.session = loggedOut
    view.rerender(page())
    expect(title()).toBe('title')

    mocks.session = pending
    view.rerender(page())
    expect(title()).toBe('title')
    expect(fetch).not.toHaveBeenCalled()
  })

  it('redirects a signed-in user and offers retry and manual login on failure', async () => {
    mocks.query = 'redirect=wordpress'
    mocks.session = loggedIn
    render(page())
    expect(title()).toBe('redirectingToWordpress')
    await settle()
    expect(title()).toBe('redirectFailed')

    fireEvent.click(screen.getByRole('button', { name: 'retry' }))
    expect(title()).toBe('redirectingToWordpress')
    await settle()

    fireEvent.click(screen.getByRole('button', { name: 'manualLogin' }))
    expect(title()).toBe('title')
    expect(fetch).toHaveBeenCalledTimes(2)
  })

  it('starts OIDC sign-in for auto_yunohost', () => {
    mocks.query = 'auto_yunohost=1'
    render(page())
    expect(title()).toBe('yunohostConnecting')
    expect(mocks.social).toHaveBeenCalledTimes(1)
  })

  it('sends a signed-in user on instead of starting OIDC', () => {
    mocks.query = 'auto_yunohost=1'
    mocks.session = loggedIn
    render(page())
    expect(mocks.push).toHaveBeenCalledWith('/')
    expect(mocks.social).not.toHaveBeenCalled()
  })

  it('starts OIDC with an invitation only once its cookie is set', async () => {
    mocks.query = 'auto_yunohost=1&invitation=abc'
    mocks.setInvitationCookie.mockResolvedValueOnce({ success: false, error: 'expired' })
    render(page())
    await settle()
    expect(title()).toBe('title')
    expect(mocks.social).not.toHaveBeenCalled()
    cleanup()

    mocks.setInvitationCookie.mockResolvedValueOnce({ success: true })
    render(page())
    expect(title()).toBe('title')
    await settle()
    expect(title()).toBe('yunohostConnecting')
    expect(mocks.social).toHaveBeenCalledTimes(1)
  })
})
