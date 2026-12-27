/**
 * Content of the fictional demo brand "Grünhof", used by `pnpm seed:gruenhof` for development data
 * and by the screenshot pipeline (`scripts/screenshots/`).
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Payload } from 'payload'
import sharp from 'sharp'
import {
  BRAND_NAME,
  BRAND_SLUG,
  COLORS,
  FONTS,
  ICONS,
  ILLUSTRATIONS,
  LOGOS,
  type IllustrationKey,
} from './artwork'

export interface SeededBrand {
  brandId: number
  templates: { id: number; name: string }[]
}

const photosDir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'photos')

/** A user-provided photo wins over the drawn illustration of the same name. */
function pictureSource(key: IllustrationKey): Buffer {
  // The folder is not part of Docker images
  const photo =
    existsSync(photosDir) &&
    readdirSync(photosDir).find((file) => new RegExp(`^${key}\\.(jpe?g|png|webp)$`, 'i').test(file))
  return photo ? readFileSync(path.join(photosDir, photo)) : Buffer.from(ILLUSTRATIONS[key])
}

const picture = (key: IllustrationKey, width: number, height: number) =>
  sharp(pictureSource(key))
    .rotate()
    .resize(width, height, { fit: 'cover' })
    .jpeg({ quality: 88 })
    .toBuffer()

const raster = (source: string, width: number) =>
  sharp(Buffer.from(source), { density: 288 }).resize({ width }).png().toBuffer()

const richText = (...paragraphs: string[]) => ({
  root: {
    type: 'root',
    children: paragraphs.map((text) => ({
      type: 'paragraph',
      children: [{ type: 'text', text, version: 1 }],
      direction: 'ltr' as const,
      format: '' as const,
      indent: 0,
      version: 1,
    })),
    direction: 'ltr' as const,
    format: '' as const,
    indent: 0,
    version: 1,
  },
})

/** Creates the brand with all its content. The database must not have it yet. */
export async function seedGruenhof(payload: Payload): Promise<SeededBrand> {
  const brand = await payload.create({
    collection: 'brands',
    data: {
      name: BRAND_NAME,
      slug: BRAND_SLUG,
      accessLevel: 'public',
      tagline: 'Gemeinsam gärtnern, mitten in der Stadt.',
      description:
        'Der Gemeinschaftsgarten Grünhof ist ein offener Ort für Nachbarschaft, Vielfalt und gutes Gemüse. Hier findet ihr alles, um in unserem Namen zu gestalten.',
      brandEssence: 'Wachsen. Teilen. Bleiben.',
      values: [
        { title: 'Gemeinschaft', description: 'Alle dürfen mitmachen.' },
        { title: 'Vielfalt', description: 'Im Beet und am Tisch.' },
        { title: 'Kreislauf', description: 'Wir verwerten, was wächst.' },
      ],

      vision: richText(
        'In jedem Viertel gibt es einen Ort, an dem Menschen gemeinsam etwas wachsen lassen.',
      ),
      selfUnderstanding: richText(
        'Wir sind ein ehrenamtlich getragener Gemeinschaftsgarten.',
        'Wir sind Treffpunkt für die Nachbarschaft, mit oder ohne grünen Daumen.',
      ),
      targetAudience: richText(
        'Nachbarinnen und Nachbarn, die gärtnern oder einfach vorbeikommen möchten.',
        'Schulen, Kitas und Vereine aus dem Viertel.',
        'Förderstellen und Verwaltung, die den Garten ermöglichen.',
      ),
      goals: [
        { title: 'Zugänglich sein', description: 'Mitmachen ohne Beitrag und Vorwissen.' },
        { title: 'Wissen teilen', description: 'Kurse und Bauaktionen für alle.' },
        { title: 'Kreisläufe schließen', description: 'Kompost, Regenwasser, eigenes Saatgut.' },
      ],
      brandPromise: richText('Bei uns ist immer jemand da, der dir zeigt, wie es geht.'),
      positioningStatement: richText(
        'Der offene Garten im Viertel: praktisch, herzlich und für alle.',
      ),
      uniqueValueProposition: richText('Gärtnern, lernen und ernten an einem Ort, ohne Parzelle.'),
      brandStory: richText(
        'Aus einer leeren Fläche wurden erst drei Hochbeete und dann ein Treffpunkt.',
      ),
      taglines: [
        { tagline: 'Gemeinsam gärtnern', context: 'primary', usage: 'Offizieller Untertitel' },
        { tagline: 'Wachsen. Teilen. Bleiben.', context: 'campaign', usage: 'Aktionen' },
      ],

      tonalityMatrix: [
        {
          context: 'behoerdlich',
          addressForm: 'sie',
          genderingApproach: 'neutral',
          rules: richText('Sachlich und knapp, etwa in Förderanträgen.'),
        },
        {
          context: 'intern',
          addressForm: 'du',
          genderingApproach: 'gender-colon',
          rules: richText('Locker und direkt, auf Augenhöhe.'),
        },
        {
          context: 'public-outreach',
          addressForm: 'du',
          genderingApproach: 'neutral',
          rules: richText('Einladend, kurze Sätze, klare Termine.'),
        },
      ],
      personality: [
        { trait: 'Herzlich', description: 'Wir heißen alle willkommen.' },
        { trait: 'Praktisch', description: 'Erst anpacken, dann erklären.' },
        { trait: 'Belehrend', description: 'Niemand muss etwas schon können.', isNot: true },
        { trait: 'Werblich', description: 'Wir laden ein, wir verkaufen nicht.', isNot: true },
      ],
      voiceAttributes: [
        { attribute: 'herzlich' },
        { attribute: 'bodenständig' },
        { attribute: 'ermutigend' },
      ],
      languageGuidelines: richText('Einfache Sprache, aktive Verben, keine Fachbegriffe ohne Not.'),
      internalCommunication: richText('Wir duzen uns und sagen offen, wo Hilfe fehlt.'),
      externalCommunication: richText('Jede Einladung nennt Ort, Zeit und wer mitmachen darf.'),
      terminologyGlossary: [
        { term: 'Hochbeet', definition: 'Unser Standardbeet, 2 × 1 Meter.' },
        { term: 'Mitmachtag', definition: 'Offener Gartentag am ersten Samstag im Monat.' },
      ],
      nameUsage: richText(
        'Kurzform: Grünhof. Langform: Gemeinschaftsgarten Grünhof.',
        'Nicht: Gruenhof, GrünHof oder GRÜNHOF.',
      ),
      boilerplateCopy: richText(
        'Der Gemeinschaftsgarten Grünhof ist ein offener, ehrenamtlich getragener Garten mitten in der Stadt.',
      ),

      colorContrastNotes: richText(
        'Fließtext braucht mindestens 4,5:1 (WCAG AA).',
        'Salbei und Sonnenblume nur mit dunklem Text kombinieren.',
      ),
      fontAccessibility: richText(
        'Fließtext mindestens 16 px. Die Handschrift nur für kurze Überschriften.',
      ),
      altTextGuidelines: richText('Beschreibe, was passiert, nicht nur was zu sehen ist.'),
      inclusiveImageryNotes: richText('Zeige Menschen jeden Alters und mit allen Fähigkeiten.'),

      brandContact: {
        name: 'Jonas Feld',
        department: 'AG Öffentlichkeit',
        email: 'hallo@gruenhof.example',
      },
      usageRights: richText('Logo und Name dürfen für Aktionen des Gartens verwendet werden.'),
      lastReviewed: '2026-09-01T12:00:00.000Z',
      hubHero: { eyebrow: 'Willkommen bei', accentColor: COLORS.blattgruen },
    },
  })

  const upload = (data: Buffer, name: string, mimetype: string, alt: string, folder?: string) =>
    payload.create({
      collection: 'media',
      data: { alt, folder, brand: brand.id },
      file: { data, name, mimetype, size: data.length },
    })

  const color = (
    name: string,
    hex: string,
    usage: string,
    colorRatio: number,
    contrastColor: string,
  ) => ({
    name,
    hex,
    usage,
    colorRatio,
    contrastColor,
    rgb: `rgb(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(', ')})`,
  })

  const palette = (
    name: string,
    type: 'primary' | 'accent' | 'neutral',
    description: string,
    colors: ReturnType<typeof color>[],
  ) =>
    payload.create({
      collection: 'color-palettes',
      data: { name, type, description, colors, brand: brand.id },
    })

  const primary = await palette('Grüntöne', 'primary', 'Unsere Leitfarben für Flächen und Titel.', [
    color('Blattgrün', COLORS.blattgruen, 'Hauptfarbe, Flächen und Buttons', 35, COLORS.weiss),
    color('Tannengrün', COLORS.tanne, 'Überschriften und Text', 15, COLORS.weiss),
    color('Salbei', COLORS.salbei, 'Ruhige Hintergründe', 10, COLORS.kompost),
  ])
  const accent = await palette('Ernte', 'accent', 'Akzente, sparsam eingesetzt.', [
    color('Tomate', COLORS.tomate, 'Aufrufe und Termine', 8, COLORS.weiss),
    color('Sonnenblume', COLORS.sonnenblume, 'Highlights', 7, COLORS.kompost),
    color('Erde', COLORS.erde, 'Illustrationen', 5, COLORS.weiss),
  ])
  await palette('Neutral', 'neutral', 'Papier und Text.', [
    color('Kreide', COLORS.kreide, 'Standard-Hintergrund', 15, COLORS.kompost),
    color('Kompost', COLORS.kompost, 'Fließtext', 5, COLORS.weiss),
  ])

  const typography = (
    name: string,
    category: 'heading' | 'body' | 'display',
    font: { family: string; url: string },
    weights: ('400' | '500' | '600' | '700')[],
    styles: { fontSize: string; lineHeight: string },
  ) =>
    payload.create({
      collection: 'typography-specs',
      data: {
        name,
        category,
        fontFamily: font.family,
        googleFontUrl: font.url,
        weights: weights.map((weight) => ({ weight })),
        styles,
        brand: brand.id,
      },
    })

  const heading = await typography('Überschriften', 'heading', FONTS.heading, ['500', '700'], {
    fontSize: '2rem',
    lineHeight: '1.2',
  })
  await typography('Fließtext', 'body', FONTS.body, ['400', '600'], {
    fontSize: '1rem',
    lineHeight: '1.6',
  })
  const handwritten = await typography('Handschrift', 'display', FONTS.display, ['700'], {
    fontSize: '1.75rem',
    lineHeight: '1.3',
  })

  // The library lists the newest first, so create them backwards to lead with the primary logo
  for (const logo of [...LOGOS].reverse()) {
    const svgFile = await upload(
      Buffer.from(logo.svg),
      `${logo.key}.svg`,
      'image/svg+xml',
      logo.name,
      'logos',
    )
    const pngFile = await upload(
      await raster(logo.svg, 1600),
      `${logo.key}.png`,
      'image/png',
      logo.name,
      'logos',
    )
    await payload.create({
      collection: 'logo-sets',
      data: {
        name: logo.name,
        variant: logo.variant,
        format: logo.format,
        files: { svg: svgFile.id, png: pngFile.id },
        dimensions: { minimumSize: { width: logo.variant === 'icon' ? 24 : 120, unit: 'px' } },
        brand: brand.id,
      },
    })
  }

  const photos = {} as Record<IllustrationKey, number>
  const captions: Record<IllustrationKey, string> = {
    beete: 'Hochbeete im Gemeinschaftsgarten',
    ernte: 'Frisch geerntete Möhren und Tomaten',
    sonnenblumen: 'Sonnenblumen am Gartenzaun',
    markt: 'Marktstand mit Gemüse aus dem Garten',
  }
  for (const key of Object.keys(captions) as IllustrationKey[]) {
    photos[key] = (
      await upload(await picture(key, 1600, 1200), `${key}.jpg`, 'image/jpeg', captions[key])
    ).id
  }

  await payload.create({
    collection: 'imagery-guidelines',
    data: {
      name: 'Bildwelt',
      overview: richText(
        'Echte Momente aus dem Garten: nah dran, bei Tageslicht, ohne Inszenierung.',
      ),
      goodExamples: [
        { image: photos.sonnenblumen, caption: captions.sonnenblumen },
        { image: photos.ernte, caption: captions.ernte },
      ],
      brand: brand.id,
    },
  })

  const icons = []
  for (const [i, entry] of ICONS.entries()) {
    const file = await upload(
      Buffer.from(entry.svg),
      `icon-${i}.svg`,
      'image/svg+xml',
      entry.name,
      'icons',
    )
    icons.push({ name: entry.name, file: file.id })
  }
  await payload.create({
    collection: 'iconography-guidelines',
    data: {
      name: 'Gartenicons',
      style: 'outline',
      description: richText('Schlichte Liniensymbole für Schilder und Aushänge.'),
      specifications: { strokeWidth: 6, cornerRadius: 3, gridSize: 96, padding: 8 },
      sizingScale: [
        { name: 'sm', size: 24, strokeWidth: 2, useCase: 'Listen und Buttons' },
        { name: 'lg', size: 96, strokeWidth: 6, useCase: 'Schilder' },
      ],
      examples: icons,
      brand: brand.id,
    },
  })

  await payload.create({
    collection: 'layout-systems',
    data: {
      name: 'Aushangraster',
      grids: [
        {
          name: 'Plakat A4',
          medium: 'print',
          width: 210,
          height: 297,
          unit: 'mm',
          columns: { count: 6, gutter: 4 },
          rows: { count: 8, gutter: 4 },
          margins: { top: 14, right: 14, bottom: 14, left: 14 },
          bleed: { top: 3, right: 3, bottom: 3, left: 3 },
        },
        {
          name: 'Website',
          medium: 'screen',
          width: 1440,
          height: 900,
          unit: 'px',
          columns: { count: 12, gutter: 24 },
          margins: { left: 48, right: 48 },
          maxContentWidth: 1280,
          breakpoints: [
            { name: 'Mobil', minWidth: 0, maxWidth: 639, columns: 4, gutter: 16, margin: 16 },
            { name: 'Desktop', minWidth: 640, columns: 12, gutter: 24, margin: 48 },
          ],
        },
        {
          name: 'Instagram Story',
          medium: 'social',
          width: 1080,
          height: 1920,
          unit: 'px',
          columns: { count: 3, gutter: 0, ratio: '2 1 1' },
          margins: { top: 64, right: 64, bottom: 64, left: 64 },
          safeZone: { top: 250, right: 64, bottom: 340, left: 64 },
          zones: [{ name: 'Logo', color: COLORS.tomate, colStart: 1, colSpan: 1 }],
        },
      ],
      spacingScale: [
        { name: 's', value: 8, unit: 'px', useCase: 'Zwischen Elementen' },
        { name: 'm', value: 16, unit: 'px', useCase: 'Standardabstand' },
        { name: 'l', value: 48, unit: 'px', useCase: 'Abschnitte' },
      ],
      brand: brand.id,
    },
  })

  const assets = [
    {
      name: 'E-Mail-Signatur',
      type: 'email-signature',
      outputType: ['digital-screen'],
      dimensions: { width: 600, height: 150, unit: 'px' },
      colorMode: 'rgb',
    },
    {
      name: 'Visitenkarte',
      type: 'business-card',
      outputType: ['print-professional'],
      dimensions: { width: 85, height: 55, unit: 'mm' },
      colorMode: 'cmyk',
    },
    {
      name: 'Briefbogen A4',
      type: 'letterhead',
      outputType: ['print-professional', 'print-office'],
      dimensions: { width: 210, height: 297, unit: 'mm' },
      colorMode: 'cmyk',
    },
    {
      name: 'Instagram Post – Quadrat',
      type: 'social-media',
      outputType: ['digital-screen', 'web'],
      dimensions: { width: 1080, height: 1080, unit: 'px' },
      colorMode: 'rgb',
    },
    {
      name: 'Präsentationsvorlage',
      type: 'presentation',
      outputType: ['digital-screen'],
      dimensions: { width: 1920, height: 1080, unit: 'px' },
      colorMode: 'rgb',
    },
  ] as const
  for (const { name, type, outputType, dimensions, colorMode } of assets) {
    await payload.create({
      collection: 'downloadable-assets',
      data: {
        name,
        type,
        outputType: [...outputType],
        description: richText(`${name} im Grünhof-Design.`),
        specifications: { dimensions, colorMode },
        usageGuidelines: richText('Nur Texte anpassen; Logo, Farben und Schriften bleiben.'),
        versioning: { version: '1.0', lastUpdated: '2026-09-01T12:00:00.000Z' },
        license: { usageScope: 'internal-only', approvalRequired: false },
        brand: brand.id,
      },
    })
  }

  // --- Builder components -----------------------------------------------------------------------

  // Fabric 7 positions objects by their centre unless told otherwise
  const origin = { originX: 'left', originY: 'top' }

  const rect = (
    name: string,
    left: number,
    top: number,
    width: number,
    height: number,
    fill: string,
  ) => ({
    type: 'Rect',
    name,
    left,
    top,
    width,
    height,
    fill,
    ...origin,
  })

  const text = (
    name: string,
    value: string,
    left: number,
    top: number,
    width: number,
    fontSize: number,
    fill: string,
    font: 'heading' | 'body' | 'display' = 'heading',
  ) => ({
    type: 'Textbox',
    name,
    text: value,
    left,
    top,
    width,
    fontSize,
    fill,
    fontFamily: FONTS[font].family,
    fontWeight: font === 'body' ? '600' : '700',
    lineHeight: 1.05,
    ...origin,
  })

  const component = async (
    name: string,
    category: 'header' | 'footer' | 'social' | 'custom',
    objects: Record<string, unknown>[],
    overridable: string[] = [],
  ) =>
    payload.create({
      collection: 'component-libraries',
      data: {
        name,
        category,
        canvasData: { type: 'group', objects },
        overridableFields: overridable.map((objectId) => ({
          objectId,
          allowedProperties: ['text' as const],
        })),
        brand: brand.id,
      },
    })

  await component(
    'Kopfzeile',
    'header',
    [
      rect('header-bg', 0, 0, 800, 90, COLORS.blattgruen),
      text('header-title', 'Titel hier eingeben', 24, 28, 752, 32, COLORS.weiss),
    ],
    ['header-title'],
  )
  await component(
    'Fußzeile',
    'footer',
    [
      rect('footer-bg', 0, 0, 800, 60, COLORS.tanne),
      text('footer-text', 'Gemeinschaftsgarten Grünhof', 24, 20, 752, 18, COLORS.kreide, 'body'),
    ],
    ['footer-text'],
  )
  await component(
    'Erntestreifen',
    'custom',
    [COLORS.tomate, COLORS.sonnenblume, COLORS.salbei, COLORS.blattgruen, COLORS.erde].map(
      (fill, i) => rect(`stripe-${i + 1}`, i * 160, 0, 160, 12, fill),
    ),
  )
  await component(
    'Mitmach-Button',
    'social',
    [
      { ...rect('cta-bg', 0, 0, 260, 60, COLORS.tomate), rx: 12, ry: 12 },
      text('cta-text', 'Komm vorbei!', 40, 14, 180, 28, COLORS.weiss, 'display'),
    ],
    ['cta-text'],
  )

  await payload.create({
    collection: 'moodboards',
    data: {
      name: 'Sommer im Garten',
      brand: brand.id,
      status: 'published',
      items: [
        { itemType: 'image', media: photos.beete, size: 'large' },
        { itemType: 'image', media: photos.markt },
        { itemType: 'image', media: photos.ernte },
        { itemType: 'text', textContent: 'Wachsen. Teilen. Bleiben.', textStyle: 'quote' },
      ],
    },
  })

  await payload.create({
    collection: 'guidelines',
    data: {
      title: 'Aushänge & Plakate',
      slug: 'aushaenge',
      category: 'templates',
      visibility: 'public',
      featuredImage: photos.markt,
      content: richText('So hängen wir Termine auf: ein Bild, eine Überschrift, ein Datum.'),
      brand: brand.id,
    },
  })

  // --- Templates --------------------------------------------------------------------------------

  const dataUrl = (buffer: Buffer, type: 'jpeg' | 'png') =>
    `data:image/${type};base64,${buffer.toString('base64')}`

  const image = async (
    name: string,
    key: IllustrationKey,
    left: number,
    top: number,
    width: number,
    height: number,
  ) => ({
    type: 'Image',
    name,
    src: dataUrl(await picture(key, width, height), 'jpeg'),
    left,
    top,
    width,
    height,
    ...origin,
  })

  const markSvg = LOGOS.find((l) => l.key === 'mark')!.svg
  const logo = async (left: number, top: number, size: number) => ({
    type: 'Image',
    name: 'logo',
    src: dataUrl(await raster(markSvg, size), 'png'),
    left,
    top,
    width: size,
    height: size,
    ...origin,
  })

  interface Layout {
    name: string
    description: string
    category: 'social-media' | 'print' | 'email' | 'web-banner' | 'document' | 'signage'
    preset:
      | 'instagram-post'
      | 'instagram-story'
      | 'facebook-post'
      | 'linkedin-post'
      | 'a4-portrait'
      | 'a4-landscape'
      | 'business-card'
    size: [number, number]
    photo: IllustrationKey
    headline: string
    date: string
    ground: string
    ink: string
  }

  const layouts: Layout[] = [
    {
      name: 'Visitenkarte',
      description: 'Kontaktkarte für das Gartenteam.',
      category: 'document',
      preset: 'business-card',
      size: [1050, 600],
      photo: 'beete',
      headline: 'Jonas Feld',
      date: 'hallo@gruenhof.example',
      ground: COLORS.kreide,
      ink: COLORS.tanne,
    },
    {
      name: 'Workshop-Ankündigung',
      description: 'Banner für Kurse und Bauaktionen.',
      category: 'web-banner',
      preset: 'linkedin-post',
      size: [1200, 627],
      photo: 'beete',
      headline: 'Hochbeete selber bauen',
      date: 'Workshop am 3. Oktober',
      ground: COLORS.tanne,
      ink: COLORS.kreide,
    },
    {
      name: 'Marktschild',
      description: 'Großes Schild für den Stand am Eingang.',
      category: 'signage',
      preset: 'a4-landscape',
      size: [3508, 2480],
      photo: 'markt',
      headline: 'Heute frisch geerntet',
      date: 'Nimm, was du brauchst',
      ground: COLORS.sonnenblume,
      ink: COLORS.kompost,
    },
    {
      name: 'Mitmachtag',
      description: 'Einladung zum gemeinsamen Gärtnern.',
      category: 'social-media',
      preset: 'facebook-post',
      size: [1200, 630],
      photo: 'sonnenblumen',
      headline: 'Mitmachtag im Beet',
      date: 'Jeden ersten Samstag',
      ground: COLORS.blattgruen,
      ink: COLORS.weiss,
    },
    {
      name: 'Gartencafé-Plakat',
      description: 'A4-Aushang für Schaukasten und Laden.',
      category: 'print',
      preset: 'a4-portrait',
      size: [2480, 3508],
      photo: 'sonnenblumen',
      headline: 'Gartencafé',
      date: 'Sonntags ab 14 Uhr',
      ground: COLORS.kreide,
      ink: COLORS.tanne,
    },
    {
      name: 'Saatgut-Tauschbörse',
      description: 'Story für die Tauschbörse im Frühling.',
      category: 'social-media',
      preset: 'instagram-story',
      size: [1080, 1920],
      photo: 'beete',
      headline: 'Saatgut tauschen',
      date: '21. März · 11 Uhr',
      ground: COLORS.tomate,
      ink: COLORS.weiss,
    },
    {
      // Created last so it is listed first; it is also the template shown in the editor
      name: 'Erntefest-Einladung',
      description: 'Quadratischer Post für unser Erntefest.',
      category: 'social-media',
      preset: 'instagram-post',
      size: [1080, 1080],
      photo: 'ernte',
      headline: 'Erntefest im Grünhof',
      date: 'Samstag, 12. September · 15 Uhr',
      ground: COLORS.kreide,
      ink: COLORS.tanne,
    },
  ]

  const templates: SeededBrand['templates'] = []
  for (const layout of layouts) {
    const [width, height] = layout.size
    const unit = Math.min(width, height) / 100
    const landscape = width / height > 1.4
    const margin = Math.round(6 * unit)

    const photoBox = landscape
      ? { left: Math.round(width * 0.54), top: 0, width: Math.ceil(width * 0.46), height }
      : { left: 0, top: 0, width, height: Math.round(height * 0.56) }
    const textWidth = (landscape ? photoBox.left : width) - 2 * margin
    const headlineTop = landscape ? margin : photoBox.height + Math.round(0.7 * margin)
    const headlineSize = Math.round(7.4 * unit)
    const logoSize = Math.round(14 * unit)
    // Below the headline; landscape headlines wrap, so there the date sits above the sender line
    const dateTop = landscape
      ? height - margin - logoSize - Math.round(9 * unit)
      : headlineTop + Math.round(1.55 * headlineSize)

    const canvasData = {
      version: '6.0.0',
      background: layout.ground,
      objects: [
        await image(
          'foto',
          layout.photo,
          photoBox.left,
          photoBox.top,
          photoBox.width,
          photoBox.height,
        ),
        text('titel', layout.headline, margin, headlineTop, textWidth, headlineSize, layout.ink),
        text(
          'datum',
          layout.date,
          margin,
          dateTop,
          textWidth,
          Math.round(4.4 * unit),
          layout.ink,
          'body',
        ),
        rect(
          'band',
          margin,
          height - margin - logoSize - Math.round(2.5 * unit),
          textWidth,
          Math.max(2, Math.round(0.4 * unit)),
          layout.ink,
        ),
        await logo(margin, height - margin - logoSize, logoSize),
        text(
          'absender',
          'Gemeinschaftsgarten Grünhof',
          margin + logoSize + Math.round(3 * unit),
          height - margin - Math.round(logoSize * 0.65),
          textWidth - logoSize - Math.round(3 * unit),
          Math.round(3.6 * unit),
          layout.ink,
          'body',
        ),
      ],
    }

    const locked = { canMove: false, canResize: false, canRotate: false }
    const template = await payload.create({
      collection: 'templates',
      data: {
        name: layout.name,
        description: layout.description,
        category: layout.category,
        format: { width, height, preset: layout.preset },
        status: 'published',
        brand: brand.id,
        canvasData,
        editableElements: [
          {
            elementId: 'titel',
            elementType: 'text',
            label: 'Überschrift',
            permissions: {
              ...locked,
              canEditContent: true,
              canChangeColor: true,
              canChangeFont: true,
            },
            constraints: {
              maxCharacters: 40,
              allowedColors: [primary.id, accent.id],
              allowedFonts: [heading.id, handwritten.id],
            },
          },
          {
            elementId: 'datum',
            elementType: 'text',
            label: 'Datum und Uhrzeit',
            permissions: { ...locked, canEditContent: true },
            constraints: { maxCharacters: 40 },
          },
          {
            elementId: 'foto',
            elementType: 'image',
            label: 'Foto',
            permissions: { ...locked, canEditContent: true },
            constraints: { aspectRatioLocked: true },
          },
        ],
        lockedElements: [
          { elementId: 'logo', reason: 'Das Logo bleibt, wo es ist.' },
          { elementId: 'band', reason: 'Teil des Rasters.' },
          { elementId: 'absender', reason: 'Absenderzeile.' },
        ],
      },
    })
    templates.push({ id: template.id, name: layout.name })
  }

  return { brandId: brand.id, templates }
}
