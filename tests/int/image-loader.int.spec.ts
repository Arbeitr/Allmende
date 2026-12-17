import { describe, it, expect } from 'vitest'
import imageLoader from '@/lib/image-loader'

describe('imageLoader', () => {
  it('adds width and default quality to media URLs', () => {
    expect(imageLoader({ src: '/api/media/file/abc.png', width: 640 })).toBe(
      '/api/media/file/abc.png?w=640&q=75',
    )
  })

  it('keeps an explicit quality', () => {
    expect(imageLoader({ src: '/api/media/file/abc.png', width: 256, quality: 75 })).toBe(
      '/api/media/file/abc.png?w=256&q=75',
    )
  })

  it('passes other URLs through unchanged', () => {
    expect(imageLoader({ src: '/api/platform-logo?v=1', width: 640 })).toBe(
      '/api/platform-logo?v=1',
    )
    expect(imageLoader({ src: '/icons/icon.png', width: 640 })).toBe('/icons/icon.png')
  })

  it('leaves media URLs that already have a query untouched', () => {
    expect(imageLoader({ src: '/api/media/file/abc.png?x=1', width: 640 })).toBe(
      '/api/media/file/abc.png?x=1',
    )
  })
})
