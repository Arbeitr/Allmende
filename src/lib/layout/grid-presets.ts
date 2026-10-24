export type GridUnit = 'px' | 'mm' | 'pt' | 'in'

export type GridMedium =
  | 'screen'
  | 'print'
  | 'social'
  | 'presentation'
  | 'signage'
  | 'packaging'
  | 'other'

// Bleed is a print-production concept; screen, social and slides have none
export const MEDIA_WITH_BLEED: GridMedium[] = ['print', 'signage', 'packaging', 'other']

export interface GridFormatPreset {
  key: string
  label: string
  medium: GridMedium
  unit: GridUnit
  width: number
  height: number
}

export const GRID_FORMAT_PRESETS: GridFormatPreset[] = [
  {
    key: 'desktop',
    label: 'Desktop (1440 × 900 px)',
    medium: 'screen',
    unit: 'px',
    width: 1440,
    height: 900,
  },
  {
    key: 'tablet',
    label: 'Tablet (768 × 1024 px)',
    medium: 'screen',
    unit: 'px',
    width: 768,
    height: 1024,
  },
  {
    key: 'mobile',
    label: 'Mobile (390 × 844 px)',
    medium: 'screen',
    unit: 'px',
    width: 390,
    height: 844,
  },
  {
    key: 'a3-portrait',
    label: 'A3 portrait (297 × 420 mm)',
    medium: 'print',
    unit: 'mm',
    width: 297,
    height: 420,
  },
  {
    key: 'a4-portrait',
    label: 'A4 portrait (210 × 297 mm)',
    medium: 'print',
    unit: 'mm',
    width: 210,
    height: 297,
  },
  {
    key: 'a4-landscape',
    label: 'A4 landscape (297 × 210 mm)',
    medium: 'print',
    unit: 'mm',
    width: 297,
    height: 210,
  },
  {
    key: 'a5-portrait',
    label: 'A5 portrait (148 × 210 mm)',
    medium: 'print',
    unit: 'mm',
    width: 148,
    height: 210,
  },
  {
    key: 'a6-portrait',
    label: 'A6 portrait (105 × 148 mm)',
    medium: 'print',
    unit: 'mm',
    width: 105,
    height: 148,
  },
  { key: 'dl', label: 'DL (99 × 210 mm)', medium: 'print', unit: 'mm', width: 99, height: 210 },
  {
    key: 'us-letter',
    label: 'US Letter (8.5 × 11 in)',
    medium: 'print',
    unit: 'in',
    width: 8.5,
    height: 11,
  },
  {
    key: 'business-card',
    label: 'Business card (85 × 55 mm)',
    medium: 'print',
    unit: 'mm',
    width: 85,
    height: 55,
  },
  {
    key: 'instagram-post',
    label: 'Instagram post (1080 × 1080 px)',
    medium: 'social',
    unit: 'px',
    width: 1080,
    height: 1080,
  },
  {
    key: 'instagram-story',
    label: 'Story / Reel (1080 × 1920 px)',
    medium: 'social',
    unit: 'px',
    width: 1080,
    height: 1920,
  },
  {
    key: 'facebook-post',
    label: 'Facebook post (1200 × 630 px)',
    medium: 'social',
    unit: 'px',
    width: 1200,
    height: 630,
  },
  {
    key: 'linkedin-post',
    label: 'LinkedIn post (1200 × 627 px)',
    medium: 'social',
    unit: 'px',
    width: 1200,
    height: 627,
  },
  {
    key: 'x-post',
    label: 'X post (1200 × 675 px)',
    medium: 'social',
    unit: 'px',
    width: 1200,
    height: 675,
  },
  {
    key: 'youtube-thumbnail',
    label: 'YouTube thumbnail (1280 × 720 px)',
    medium: 'social',
    unit: 'px',
    width: 1280,
    height: 720,
  },
  {
    key: 'slides-16-9',
    label: 'Slides 16:9 (1920 × 1080 px)',
    medium: 'presentation',
    unit: 'px',
    width: 1920,
    height: 1080,
  },
  {
    key: 'slides-4-3',
    label: 'Slides 4:3 (1024 × 768 px)',
    medium: 'presentation',
    unit: 'px',
    width: 1024,
    height: 768,
  },
  {
    key: 'a2-poster',
    label: 'Poster A2 (420 × 594 mm)',
    medium: 'signage',
    unit: 'mm',
    width: 420,
    height: 594,
  },
  {
    key: 'a1-poster',
    label: 'Poster A1 (594 × 841 mm)',
    medium: 'signage',
    unit: 'mm',
    width: 594,
    height: 841,
  },
]
