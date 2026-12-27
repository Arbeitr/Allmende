import type { Template } from '@/payload-types'

/** Message keys below `templates.categories`. */
export const CATEGORY_KEYS = {
  'social-media': 'socialMedia',
  print: 'print',
  presentation: 'presentation',
  email: 'email',
  'web-banner': 'webBanner',
  document: 'document',
  signage: 'signage',
  other: 'other',
} as const satisfies Record<Template['category'], string>

/** Message keys below `templates.formats` for presets whose name is not a brand name. */
export const FORMAT_KEYS: Partial<Record<string, 'a4Portrait' | 'a4Landscape' | 'custom'>> = {
  'a4-portrait': 'a4Portrait',
  'a4-landscape': 'a4Landscape',
  custom: 'custom',
}
