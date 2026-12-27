/**
 * Vector artwork and brand tokens of the fictional demo brand "Grünhof".
 * Everything is drawn in code so the screenshots are reproducible and free of third-party rights.
 */

export const BRAND_NAME = 'Grünhof'
export const BRAND_SLUG = 'gruenhof'

export const COLORS = {
  blattgruen: '#2F6B3A',
  tanne: '#1E4429',
  salbei: '#A8C3A0',
  tomate: '#B83D24',
  sonnenblume: '#F2B441',
  erde: '#7A5238',
  kreide: '#F7F3E9',
  kompost: '#2B2622',
  weiss: '#FFFFFF',
} as const

const googleFont = (query: string) =>
  `https://fonts.googleapis.com/css2?family=${query}&display=swap`

export const FONTS = {
  heading: { family: 'Fraunces', url: googleFont('Fraunces:opsz,wght@9..144,500;9..144,700') },
  body: { family: 'Inter', url: googleFont('Inter:wght@400;600') },
  display: { family: 'Caveat', url: googleFont('Caveat:wght@700') },
} as const

const svg = (width: number, height: number, body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${body}</svg>`

// --- Logo ---------------------------------------------------------------------------------------

/** Sprout in a circle, 200×200. */
const mark = (disc: string, leaf: string, accent: string) => `
  <circle cx="100" cy="100" r="100" fill="${disc}"/>
  <path d="M100 164 V92" stroke="${leaf}" stroke-width="12" stroke-linecap="round" fill="none"/>
  <path d="M96 112 C58 112 40 90 40 58 C74 56 96 74 96 112 Z" fill="${leaf}"/>
  <path d="M104 96 C104 56 126 36 162 36 C164 74 142 96 104 96 Z" fill="${accent}"/>
  <path d="M62 164 C82 154 118 154 138 164" stroke="${leaf}" stroke-width="10" stroke-linecap="round" fill="none"/>`

/** Monoline lettering "Grünhof", drawn as paths so it renders without any font. About 470×125. */
const wordmark = (ink: string, dots: string) => {
  const stroke = (d: string, x: number) =>
    `<path transform="translate(${x} 112)" d="${d}" fill="none" stroke="${ink}" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/>`
  const n = 'M0 0 V-56 M0 -34 C0 -64 44 -64 44 -34 V0'
  return [
    stroke('M56 -68 C44 -86 0 -84 0 -40 C0 4 54 10 60 -36 H36', 10),
    stroke('M0 0 V-56 M0 -32 C4 -52 18 -60 30 -52', 94),
    stroke('M0 -56 V-22 C0 8 44 8 44 -22 M44 -56 V0', 150),
    `<circle cx="161" cy="32" r="8" fill="${dots}"/><circle cx="183" cy="32" r="8" fill="${dots}"/>`,
    stroke(n, 219),
    stroke('M0 0 V-86 M0 -34 C0 -64 44 -64 44 -34 V0', 288),
    stroke('M24 -56 C-8 -56 -8 0 24 0 C56 0 56 -56 24 -56 Z', 356),
    stroke('M12 0 V-70 C12 -86 26 -90 36 -82 M0 -52 H30', 426),
  ].join('')
}

type LogoTone = { disc: string; leaf: string; accent: string; ink: string; dots: string }

const fullColor: LogoTone = {
  disc: COLORS.blattgruen,
  leaf: COLORS.kreide,
  accent: COLORS.sonnenblume,
  ink: COLORS.tanne,
  dots: COLORS.tomate,
}

const reversed: LogoTone = {
  disc: COLORS.kreide,
  leaf: COLORS.blattgruen,
  accent: COLORS.sonnenblume,
  ink: COLORS.weiss,
  dots: COLORS.sonnenblume,
}

const horizontal = (tone: LogoTone, background?: string) =>
  svg(
    780,
    240,
    `${background ? `<rect width="780" height="240" fill="${background}"/>` : ''}
     <g transform="translate(20 20)">${mark(tone.disc, tone.leaf, tone.accent)}</g>
     <g transform="translate(250 40) scale(1.08)">${wordmark(tone.ink, tone.dots)}</g>`,
  )

export const LOGOS = [
  {
    key: 'primary',
    name: 'Grünhof Hauptlogo',
    variant: 'primary',
    format: 'full-color',
    svg: horizontal(fullColor),
  },
  {
    key: 'stacked',
    name: 'Grünhof gestapelt',
    variant: 'vertical',
    format: 'full-color',
    svg: svg(
      520,
      420,
      `<g transform="translate(160 20)">${mark(fullColor.disc, fullColor.leaf, fullColor.accent)}</g>
       <g transform="translate(24 260)">${wordmark(fullColor.ink, fullColor.dots)}</g>`,
    ),
  },
  {
    key: 'mark',
    name: 'Grünhof Bildmarke',
    variant: 'icon',
    format: 'full-color',
    svg: svg(
      240,
      240,
      `<g transform="translate(20 20)">${mark(fullColor.disc, fullColor.leaf, fullColor.accent)}</g>`,
    ),
  },
  {
    key: 'reversed',
    name: 'Grünhof invertiert',
    variant: 'reversed',
    format: 'white',
    // The background equals the brand accent, so the logo sits seamlessly on the hub tile
    svg: horizontal(reversed, COLORS.blattgruen),
    // Without that background, for placing on a dark video scene
    transparent: horizontal(reversed),
  },
  {
    key: 'wordmark',
    name: 'Grünhof Wortmarke',
    variant: 'wordmark',
    format: 'black',
    svg: svg(
      520,
      170,
      `<g transform="translate(24 24)">${wordmark(COLORS.kompost, COLORS.kompost)}</g>`,
    ),
  },
  {
    key: 'mono',
    name: 'Grünhof einfarbig',
    variant: 'monochrome',
    format: 'single-color',
    svg: horizontal({
      disc: COLORS.tanne,
      leaf: COLORS.weiss,
      accent: COLORS.weiss,
      ink: COLORS.tanne,
      dots: COLORS.tanne,
    }),
  },
] as const

// --- Illustrations ------------------------------------------------------------------------------

const leaf = (x: number, y: number, size: number, angle: number, fill: string) =>
  `<path transform="translate(${x} ${y}) rotate(${angle}) scale(${size / 100})" d="M0 0 C-48 -18 -52 -78 0 -112 C52 -78 48 -18 0 0 Z" fill="${fill}"/>`

const sunflower = (x: number, y: number, r: number) => {
  const petals = Array.from(
    { length: 14 },
    (_, i) =>
      `<ellipse transform="rotate(${(i * 360) / 14} ${x} ${y})" cx="${x}" cy="${y - r * 0.82}" rx="${r * 0.22}" ry="${r * 0.55}" fill="${COLORS.sonnenblume}"/>`,
  ).join('')
  return `<path d="M${x} ${y} V${y + r * 8}" stroke="${COLORS.blattgruen}" stroke-width="${r * 0.16}" fill="none"/>
    ${leaf(x, y + r * 2.6, r * 1.3, -62, COLORS.blattgruen)}${leaf(x, y + r * 2, r * 1.1, 58, COLORS.blattgruen)}
    ${petals}<circle cx="${x}" cy="${y}" r="${r * 0.52}" fill="${COLORS.erde}"/>`
}

const tomato = (x: number, y: number, r: number) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${COLORS.tomate}"/>
   <circle cx="${x - r * 0.32}" cy="${y - r * 0.3}" r="${r * 0.2}" fill="#fff" opacity=".35"/>
   ${leaf(x, y - r * 0.82, r * 0.7, -55, COLORS.tanne)}${leaf(x, y - r * 0.82, r * 0.7, 55, COLORS.tanne)}${leaf(x, y - r * 0.82, r * 0.6, 0, COLORS.tanne)}`

const carrot = (x: number, y: number, s: number) =>
  `<g transform="translate(${x} ${y}) scale(${s})">
     ${leaf(0, 0, 90, -34, COLORS.blattgruen)}${leaf(0, 0, 110, 0, COLORS.tanne)}${leaf(0, 0, 90, 34, COLORS.blattgruen)}
     <path d="M-34 0 C-30 -14 30 -14 34 0 L4 150 C2 158 -2 158 -4 150 Z" fill="#E07B2A"/>
     <path d="M-24 36 H-2 M20 62 H4 M-16 92 H-2" stroke="#B85F18" stroke-width="5" stroke-linecap="round"/>
   </g>`

const raisedBed = (x: number, y: number, w: number, plant: string) => {
  const plants = Array.from({ length: Math.floor(w / 110) }, (_, i) => {
    const px = x + 70 + i * 110
    return `${leaf(px, y + 8, 100, -40, plant)}${leaf(px, y + 8, 130, 4, COLORS.blattgruen)}${leaf(px, y + 8, 95, 44, plant)}`
  }).join('')
  return `${plants}<rect x="${x}" y="${y}" width="${w}" height="120" rx="10" fill="${COLORS.erde}"/>
    <path d="M${x + 12} ${y + 40} H${x + w - 12} M${x + 12} ${y + 80} H${x + w - 12}" stroke="#5F3F2B" stroke-width="6"/>`
}

const scene = (sky: string, ground: string, body: string) =>
  svg(
    1600,
    1200,
    `<rect width="1600" height="1200" fill="${sky}"/>
     <circle cx="1290" cy="230" r="120" fill="${COLORS.sonnenblume}"/>
     <path d="M0 720 C360 560 700 640 960 700 S1420 620 1600 660 V1200 H0 Z" fill="${COLORS.salbei}"/>
     <path d="M0 860 C420 780 1100 900 1600 820 V1200 H0 Z" fill="${ground}"/>
     ${body}`,
  )

export type IllustrationKey = 'beete' | 'ernte' | 'sonnenblumen' | 'markt'

/** Stand-ins for photos; `scripts/screenshots/photos/<key>.jpg` overrides the drawing. */
export const ILLUSTRATIONS: Record<IllustrationKey, string> = {
  beete: scene(
    '#DCEBD9',
    '#7FA374',
    `${sunflower(1500, 640, 90)}${sunflower(70, 700, 70)}${raisedBed(120, 780, 560, '#5F9A55')}${raisedBed(860, 840, 600, '#86B86A')}${raisedBed(330, 1010, 900, '#4E8A48')}`,
  ),
  ernte: scene(
    '#FBE9C6',
    '#8C6A4A',
    `${carrot(300, 700, 2)}${carrot(470, 730, 1.7)}${tomato(820, 880, 150)}${tomato(1060, 950, 120)}${tomato(700, 1010, 100)}${carrot(1360, 720, 2.1)}`,
  ),
  sonnenblumen: scene(
    '#CFE3EC',
    '#6E9462',
    `${sunflower(300, 520, 150)}${sunflower(700, 640, 120)}${sunflower(1040, 470, 165)}${sunflower(1380, 700, 110)}`,
  ),
  markt: scene(
    '#F6DCCF',
    '#B7A184',
    `<path d="M270 620 V1050 M1330 620 V1050" stroke="${COLORS.erde}" stroke-width="30"/>
     <path d="M300 430 H1300 L1400 620 H200 Z" fill="${COLORS.tomate}"/>
     ${[0, 1, 2, 3].map((i) => `<path d="M${420 + i * 220} 430 h110 l12 190 h-132 Z" fill="${COLORS.kreide}"/>`).join('')}
     <rect x="230" y="850" width="1140" height="60" rx="12" fill="${COLORS.erde}"/>
     ${[360, 500, 640].map((x) => tomato(x, 800, 62)).join('')}${carrot(860, 700, 1)}${carrot(960, 700, 1)}${tomato(1180, 800, 70)}`,
  ),
}

// --- Icons --------------------------------------------------------------------------------------

const icon = (body: string) =>
  svg(
    96,
    96,
    `<g fill="none" stroke="${COLORS.tanne}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round">${body}</g>`,
  )

export const ICONS = [
  {
    name: 'Gießkanne',
    svg: icon(
      '<path d="M28 40h34v38H28zM62 52l24-18M80 28l12 14M28 46C8 46 8 70 28 70M36 40c0-14 18-14 18 0"/>',
    ),
  },
  {
    name: 'Karotte',
    svg: icon('<path d="M36 40c8-8 28 12 20 20L18 82zM50 40l8-24M54 44l20-16M56 50l26-2"/>'),
  },
  {
    name: 'Sonne',
    svg: icon(
      '<circle cx="48" cy="48" r="18"/><path d="M48 8v12M48 76v12M8 48h12M76 48h12M20 20l9 9M67 67l9 9M76 20l-9 9M29 67l-9 9"/>',
    ),
  },
]
