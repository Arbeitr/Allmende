import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { createElement } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { TemplateWizard } from '../../src/components/template-builder/TemplateWizard'

vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }))

const DRAFT_KEY = 'template-wizard-draft'
const draft = {
  name: 'Summer campaign',
  description: '',
  category: '',
  formatType: '',
  tags: [],
  preset: 'instagram-post',
  width: 1080,
  height: 1080,
  dpi: 72,
  brandId: '',
}

const mount = () => render(createElement(TemplateWizard, { brands: [] }))
const wait = () => act(() => vi.advanceTimersByTime(800))
const storedName = () => JSON.parse(localStorage.getItem(DRAFT_KEY) ?? '{}').name
const nameField = () => document.getElementById('template-name') as HTMLInputElement
const click = (label: string) => fireEvent.click(screen.getByRole('button', { name: label }))

describe('TemplateWizard draft', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    localStorage.setItem(DRAFT_KEY, JSON.stringify(draft))
  })

  afterEach(() => {
    cleanup()
    localStorage.clear()
    vi.useRealTimers()
  })

  it('keeps the draft while the prompt is open and across a reload', () => {
    mount()
    wait()
    expect(storedName()).toBe(draft.name)

    cleanup()
    mount()
    wait()
    expect(screen.getByRole('button', { name: 'resume' })).toBeTruthy()
    expect(storedName()).toBe(draft.name)
  })

  it('restores the draft on resume and keeps auto-saving', () => {
    mount()
    wait()
    click('resume')
    expect(nameField().value).toBe(draft.name)

    fireEvent.change(nameField(), { target: { value: 'Winter campaign' } })
    wait()
    expect(storedName()).toBe('Winter campaign')
  })

  it('drops the draft on discard', () => {
    mount()
    click('discard')
    expect(localStorage.getItem(DRAFT_KEY)).toBeNull()

    wait()
    expect(nameField().value).toBe('')
    expect(storedName()).toBe('')
  })
})
