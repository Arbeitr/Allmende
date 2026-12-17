import type { ImageLoaderProps } from 'next/image'

const MEDIA_PREFIX = '/api/media/file/'

// Resized by the authenticated media route instead of /_next/image, which drops session cookies.
export default function imageLoader({ src, width, quality }: ImageLoaderProps): string {
  if (!src.startsWith(MEDIA_PREFIX) || src.includes('?')) return src
  return `${src}?w=${width}&q=${quality ?? 75}`
}
