import 'dotenv/config'
import { getPayload } from 'payload'
import config from '../src/payload.config'
import { assertSeedAllowed } from './seed-guard'

/**
 * Seed script for QuPiLs (Queer Professionals im Landesdienst) brand data
 * Based on brand guidelines from http://145.223.85.93:4000/
 */

// Helper to create Lexical richText content
function createRichText(paragraphs: string[]) {
  return {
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
  }
}

async function seedQuPiLs() {
  assertSeedAllowed('seed:qupils')
  console.log('🏳️‍🌈 Seeding QuPiLs Brand Data...')

  const payload = await getPayload({ config: await config })

  // Check if QuPiLs brand already exists
  const existingBrand = await payload.find({
    collection: 'brands',
    where: { name: { equals: 'QuPiLs' } },
    limit: 1,
  })

  if (existingBrand.docs.length > 0) {
    console.log('⚠️  QuPiLs brand already exists. Skipping.')
    process.exit(0)
  }

  // ==========================================
  // 1. CREATE BRAND
  // ==========================================
  console.log('Creating QuPiLs brand...')

  const brand = await payload.create({
    collection: 'brands',
    data: {
      name: 'QuPiLs',
      tagline: 'Queer Professionals im Landesdienst',
      description:
        'QuPiLs ist das Netzwerk für queere Mitarbeitende im öffentlichen Dienst des Landes Hessen. Wir setzen uns für Sichtbarkeit, Vernetzung und Gleichstellung ein.',

      // Core values
      values: [
        {
          title: 'Inklusivität & Diversität',
          description: 'Wir fördern und feiern die Vielfalt unserer Community.',
          icon: 'users',
        },
        {
          title: 'Gleichstellung & Respekt',
          description: 'Jede Person wird mit Würde und Respekt behandelt.',
          icon: 'equal',
        },
        {
          title: 'Offenheit & Transparenz',
          description: 'Wir kommunizieren offen und handeln transparent.',
          icon: 'eye',
        },
        {
          title: 'Professionalität & Kompetenz',
          description: 'Wir verbinden queere Identität mit professionellem Auftreten.',
          icon: 'briefcase',
        },
        {
          title: 'Verständlichkeit & Klarheit',
          description: 'Unsere Botschaften sind klar und für alle zugänglich.',
          icon: 'message-circle',
        },
      ],

      // Vision
      vision: createRichText([
        'Unsere Arbeit fundiert auf dem APAV 2.0. Wir stehen ein für mehr Sichtbarkeit geschlechtlicher und sexueller Vielfalt sowie der Prävention von Diskriminierung.',
        'Mit unserem Handeln schaffen wir sichere Räume und positive Veränderung für mehr Vielfalt. Dabei sind wir zugänglich und dynamisch und orientieren uns gleichzeitig an einem behördlichen Kommunikationsstil.',
      ]),

      // Self-Understanding
      selfUnderstanding: createRichText([
        'Wir sind ein Selbsthilfe-Netzwerk für queere Mitarbeitende im Landesdienst Hessen.',
        'Wir sind ein Kontaktpunkt für Landesbeschäftigte, die Unterstützung und Vernetzung suchen.',
        'Wir sind präsent auf Veranstaltungen und setzen uns aktiv für Sichtbarkeit ein.',
      ]),

      // Target Audience
      targetAudience: createRichText([
        'QuPiLs – Queer Professionals im Landesdienst: Die QuPiLs sind alle, die das Netzwerk aktiv mitgestalten. Da wir über Hessen verteilt sind, ist ein gutes und zielführendes internes Marketing von großer Bedeutung.',
        'Queere Landesbeschäftigte: Diese Zielgruppe umfasst alle queeren Mitarbeitenden im Landesdienst, unabhängig von ihrer Position oder beruflichen Qualifikation.',
        'Führungspersonen: Entscheidungsträger und Führungskräfte im Landesdienst stellen eine strategisch wichtige Zielgruppe dar.',
        'Nicht-Queere Akteure: Verbündete und interessierte Kolleg*innen im Landesdienst, die sich für Diversität und Inklusion einsetzen.',
      ]),

      // Goals
      goals: [
        {
          title: 'Sichtbarkeit schaffen',
          description: 'Queere Themen und Personen im öffentlichen Dienst sichtbar machen.',
        },
        {
          title: 'Vernetzung fördern',
          description: 'Queere Mitarbeitende im Landesdienst miteinander verbinden.',
        },
        {
          title: 'Strukturelle Veränderungen',
          description: 'Diversitätsfördernde Maßnahmen auf allen Verwaltungsebenen implementieren.',
        },
        {
          title: 'Diskriminierung vorbeugen',
          description: 'Sichere Räume schaffen und gegen Diskriminierung am Arbeitsplatz vorgehen.',
        },
      ],

      // Brand Promise
      brandPromise: createRichText([
        'QuPiLs verspricht queeren Mitarbeitenden im Landesdienst ein vertrauenswürdiges Netzwerk, das Sichtbarkeit schafft, Vernetzung fördert und sich aktiv für Gleichstellung einsetzt.',
      ]),

      // Positioning
      positioningStatement: createRichText([
        'QuPiLs positioniert sich als das führende Netzwerk für queere Professionals im öffentlichen Dienst Hessens – professionell, zugänglich und dynamisch.',
      ]),

      // Brand Essence
      brandEssence: 'Vielfalt im Dienst',

      // Taglines
      taglines: [
        {
          tagline: 'Queer Professionals im Landesdienst',
          context: 'primary',
          usage: 'Offizieller Untertitel',
        },
        {
          tagline: 'Vielfalt. Sichtbarkeit. Vernetzung.',
          context: 'secondary',
          usage: 'Alternative Kurzform',
        },
      ],

      // ==========================================
      // COMMUNICATION / TONALITY
      // ==========================================
      tonalityMatrix: [
        {
          context: 'behoerdlich',
          addressForm: 'sie',
          genderingApproach: 'neutral',
          rules: createRichText([
            'Formelle Sie-Form in offiziellen Stellungnahmen, Berichten oder Pressemitteilungen.',
            'Gendern vermeiden; stattdessen neutrale Formulierungen verwenden.',
            'Sachlicher, expertischer Tonfall.',
          ]),
        },
        {
          context: 'intern',
          addressForm: 'du',
          genderingApproach: 'gender-star',
          rules: createRichText([
            'Seriöse Du-Form für den internen Austausch.',
            'Gender-Stern (*) als Standard-Genderform.',
            'Hierarchiefreie Kommunikation: Alle Mitglieder begegnen sich auf Augenhöhe.',
            'Inklusiver Sprachgebrauch: Niemanden sprachlich ausschließen.',
          ]),
        },
        {
          context: 'public-outreach',
          addressForm: 'hybrid',
          genderingApproach: 'neutral',
          rules: createRichText([
            'Hybridform mit genderneutraler Anrede.',
            'Persönliche Ansprache (Du-Form) auf Social Media und Web.',
            'Verständliche, klare und inklusive Botschaften.',
            'Selbstbewusste und offene Positionierung für Diversität.',
          ]),
        },
      ],

      // Personality
      personality: [
        {
          trait: 'Seriös',
          description: 'Zuverlässigkeit und Fachkompetenz ohne Zugänglichkeit zu verlieren.',
          isNot: false,
        },
        {
          trait: 'Sichtbar',
          description: 'Queere Themen und Personen angemessen repräsentieren.',
          isNot: false,
        },
        {
          trait: 'Elegant',
          description: 'Kultivierte, anspruchsvolle Kommunikation.',
          isNot: false,
        },
        {
          trait: 'Dynamisch',
          description: 'Bewegung und frischen Wind in etablierte Strukturen bringen.',
          isNot: false,
        },
        {
          trait: 'Zeitgemäß',
          description: 'Am Puls der Zeit ohne kurzlebigen Trends nachzulaufen.',
          isNot: false,
        },
        {
          trait: 'Lässig',
          description: 'Entspannte Herangehensweise ohne unnötige Formalitäten.',
          isNot: false,
        },
        {
          trait: 'Verspielt',
          description: 'Kreative Elemente wo angebracht einsetzen.',
          isNot: false,
        },
        {
          trait: 'Subtil',
          description: 'Feines Gespür für Situationen, Zurückhaltung wo gefragt.',
          isNot: false,
        },
        // What the brand is NOT
        {
          trait: 'Simpel',
          description: 'Wir vereinfachen nicht auf Kosten von Differenzierung und Tiefe.',
          isNot: true,
        },
        {
          trait: 'Teuer/Exklusiv',
          description: 'Unsere Angebote sind für alle Mitglieder erreichbar.',
          isNot: true,
        },
        {
          trait: 'Aggressiv',
          description: 'Wir setzen auf Dialog und Verständigung, nicht Konfrontation.',
          isNot: true,
        },
        {
          trait: 'Naiv',
          description: 'Wir begegnen Herausforderungen mit Realismus und Erfahrung.',
          isNot: true,
        },
      ],

      // Voice Attributes
      voiceAttributes: [
        { attribute: 'selbstbewusst' },
        { attribute: 'professionell' },
        { attribute: 'zugänglich' },
        { attribute: 'inklusiv' },
        { attribute: 'kompetent' },
      ],

      // Language Guidelines
      languageGuidelines: createRichText([
        'Unsere Kommunikation ist geprägt von Wertschätzung, Klarheit und Zugänglichkeit.',
        'Wir unterscheiden zwischen interner und externer Kommunikation.',
        'Mehrsprachigkeit wird begrüßt – wir bemühen uns um Verständlichkeit für alle.',
        'Flexible Anredeformen: Individuelle Präferenzen werden respektiert.',
        'Vertraulichkeit: Sensible Themen und persönliche Daten werden sicher behandelt.',
      ]),

      // Internal Communication
      internalCommunication: createRichText([
        'Innerhalb unseres Netzwerks leben wir eine Kultur der Offenheit und Gleichberechtigung:',
        '• Hierarchiefreie Kommunikation: Alle Mitglieder begegnen sich auf Augenhöhe.',
        '• Mehrsprachigkeit fördern: Wir begrüßen sprachliche Vielfalt.',
        '• Flexible Anredeformen: Du-Form oder personenbezogene Anrede nach Präferenz.',
        '• Inklusiver Sprachgebrauch: Niemanden sprachlich ausschließen.',
        '• Vertraulichkeit bei sensiblen Themen.',
      ]),

      // External Communication
      externalCommunication: createRichText([
        'Nach außen treten wir selbstbewusst, professionell und kompetent auf:',
        '• Sachlicher, expertischer Tonfall in offiziellen Stellungnahmen (Sie-Form).',
        '• Persönliche Ansprache (Du-Form) auf Social Media und Web.',
        '• Verständliche, klare und inklusive Botschaften.',
        '• Selbstbewusste Positionierung für Diversität, Gleichstellung und Respekt.',
      ]),

      // Terminology Glossary
      terminologyGlossary: [
        {
          term: 'QuPiLs',
          definition:
            'Kurzform für "Queer Professionals im Landesdienst". Verbindliche Schreibweise.',
        },
        { term: 'Queer Professionals im Landesdienst', definition: 'Langform des Netzwerknamens.' },
        {
          term: 'APAV 2.0',
          definition: 'Aktionsplan für Akzeptanz und Vielfalt des Landes Hessen.',
        },
        { term: 'Landesdienst', definition: 'Öffentlicher Dienst des Landes Hessen.' },
      ],

      // Name Usage
      nameUsage: createRichText([
        'Kurzform: QuPiLs',
        'Langform: Queer Professionals im Landesdienst',
        'Die Schreibweise "QuPiLs" ist verbindlich und sollte stets einheitlich verwendet werden.',
        'Falsch: Qupils, QUPILS, qupils, QuPils',
      ]),

      // Boilerplate Copy
      boilerplateCopy: createRichText([
        'QuPiLs – Queer Professionals im Landesdienst – ist das Netzwerk für queere Mitarbeitende im öffentlichen Dienst des Landes Hessen. Wir setzen uns für Sichtbarkeit geschlechtlicher und sexueller Vielfalt sowie die Prävention von Diskriminierung ein.',
        'Als ehrenamtliches Netzwerk schaffen wir sichere Räume, fördern Vernetzung und arbeiten an positiven Veränderungen für mehr Vielfalt im Landesdienst.',
      ]),

      // ==========================================
      // ACCESSIBILITY
      // ==========================================
      colorContrastNotes: createRichText([
        'Alle Texte müssen einen Mindestkontrast von 4.5:1 (WCAG AA) aufweisen.',
        'Für große Texte (18pt+) ist ein Kontrast von 3:1 ausreichend.',
        'Primärfarbe Hessen-Blau #3057a4 mit Weiß erreicht 6.7:1 Kontrast.',
      ]),

      fontAccessibility: createRichText([
        'Mindestschriftgröße für Fließtext: 16px (1rem).',
        'Zeilenabstand mindestens 1.5.',
        'Keine rein dekorativen Schriften für wichtige Inhalte.',
      ]),

      altTextGuidelines: createRichText([
        'Alle Bilder benötigen aussagekräftige Alt-Texte.',
        'Dekorative Elemente: alt="" (leer) verwenden.',
        'Komplexe Grafiken: Ausführliche Beschreibung oder Verweis auf Alternativformat.',
      ]),

      inclusiveImageryNotes: createRichText([
        'Bilder zeigen ein breites Spektrum von Identitäten.',
        'Stereotypen und Klischees vermeiden.',
        'Authentische, respektvolle Darstellungen priorisieren.',
        'Diverse Geschlechter, Ethnien, Altersgruppen und Fähigkeiten repräsentieren.',
      ]),

      // ==========================================
      // GOVERNANCE
      // ==========================================
      brandContact: {
        name: 'QuPiLs Koordination',
        email: 'kontakt@qupils.de',
        department: 'Netzwerk-Koordination',
      },

      usageRights: createRichText([
        'Die Markenzeichen von QuPiLs sind urheberrechtlich geschützt.',
        'Verwendung nur mit Genehmigung der Netzwerk-Koordination.',
        'Für interne Netzwerk-Zwecke ist die Nutzung freigegeben.',
      ]),

      lastReviewed: new Date().toISOString().split('T')[0],
    },
    draft: true,
  })

  console.log(`✅ Created brand: ${brand.name} (ID: ${brand.id})`)

  // ==========================================
  // 2. CREATE COLOR PALETTES
  // ==========================================
  console.log('Creating QuPiLs color palettes...')

  // Primary Palette - Hessen-Blau with shades
  const primaryPalette = await payload.create({
    collection: 'color-palettes',
    data: {
      name: 'Hessen-Blau',
      type: 'primary',
      description:
        'Primäre Markenfarbe basierend auf dem offiziellen Hessen-Blau. Verwendet für Hauptelemente und Markenidentifikation.',
      colorRatioGuidelines: createRichText([
        'Hessen-Blau sollte ca. 60% der Farbfläche ausmachen.',
        'Weiß und neutrale Töne: 30%',
        'Akzentfarben (Sekundär): 10%',
      ]),
      colors: [
        {
          name: 'Hessen-Blau 100',
          shade: '100',
          hex: '#ffffff',
          usage: 'Hellster Ton, für Hintergründe',
          contrastColor: '#040d1c',
        },
        {
          name: 'Hessen-Blau 200',
          shade: '200',
          hex: '#CBD5E8',
          usage: 'Leichte Akzente',
          contrastColor: '#040d1c',
        },
        {
          name: 'Hessen-Blau 300',
          shade: '300',
          hex: '#98ABD2',
          usage: 'Hover-States auf hellem Grund',
          contrastColor: '#040d1c',
        },
        {
          name: 'Hessen-Blau 400',
          shade: '400',
          hex: '#6481BB',
          usage: 'Sekundäre Elemente',
          contrastColor: '#ffffff',
        },
        {
          name: 'Hessen-Blau 500',
          shade: '500',
          hex: '#3057a4',
          usage: 'Hauptfarbe – Primäre Buttons, Links, Logo',
          contrastColor: '#ffffff',
          colorRatio: 60,
        },
        {
          name: 'Hessen-Blau 600',
          shade: '600',
          hex: '#254482',
          usage: 'Hover-States',
          contrastColor: '#ffffff',
        },
        {
          name: 'Hessen-Blau 700',
          shade: '700',
          hex: '#1a3260',
          usage: 'Aktive/Pressed States',
          contrastColor: '#ffffff',
        },
        {
          name: 'Hessen-Blau 800',
          shade: '800',
          hex: '#0f203e',
          usage: 'Dunkle Hintergründe',
          contrastColor: '#ffffff',
        },
        {
          name: 'Hessen-Blau 900',
          shade: '900',
          hex: '#040d1c',
          usage: 'Dunkelster Ton – Mitternachts-Blau',
          contrastColor: '#ffffff',
        },
      ],
      accessiblePairs: [
        {
          foregroundColor: '#ffffff',
          backgroundColor: '#3057a4',
          contrastRatio: 6.7,
          wcagLevel: 'AA',
          useCase: 'Weißer Text auf Hessen-Blau',
        },
        {
          foregroundColor: '#040d1c',
          backgroundColor: '#ffffff',
          contrastRatio: 19.4,
          wcagLevel: 'AAA',
          useCase: 'Schwarzer Text auf Weiß',
        },
        {
          foregroundColor: '#ffffff',
          backgroundColor: '#254482',
          contrastRatio: 8.9,
          wcagLevel: 'AAA',
          useCase: 'Weißer Text auf Blau 600',
        },
      ],
      brand: brand.id,
    },
  })

  // Secondary Palette - Rainbow/Pride Colors
  const secondaryPalette = await payload.create({
    collection: 'color-palettes',
    data: {
      name: 'Regenbogenfarben',
      type: 'secondary',
      description:
        'Sekundäre Akzentfarben inspiriert von Pride-Farben. Sparsam und gezielt einsetzen für Vielfalt und Akzente.',
      colorRatioGuidelines: createRichText([
        'Regenbogenfarben nur als Akzente verwenden (max. 10% der Gesamtfläche).',
        'Nie mehr als 2-3 Regenbogenfarben gleichzeitig.',
        'Immer in Kombination mit Hessen-Blau oder neutralen Tönen.',
      ]),
      colors: [
        {
          name: 'Leben (Rot)',
          hex: '#e30a13',
          usage: 'Energie, Leidenschaft – sparsam für Highlights',
          contrastColor: '#ffffff',
          colorRatio: 2,
        },
        {
          name: 'Heilung (Orange)',
          hex: '#f28b1a',
          usage: 'Wärme, Kreativität – für Akzente',
          contrastColor: '#000000',
          colorRatio: 2,
        },
        {
          name: 'Sonnenlicht (Gelb)',
          hex: '#fdeb1d',
          usage: 'Optimismus, Aufmerksamkeit – für Highlights',
          contrastColor: '#000000',
          colorRatio: 2,
        },
        {
          name: 'Natur (Grün)',
          hex: '#088236',
          usage: 'Wachstum, Harmonie – für positive Akzente',
          contrastColor: '#ffffff',
          colorRatio: 2,
        },
        {
          name: 'Geist (Violett)',
          hex: '#702282',
          usage: 'Spiritualität, Kreativität – für besondere Elemente',
          contrastColor: '#ffffff',
          colorRatio: 2,
        },
      ],
      brand: brand.id,
    },
  })

  // Neutral Palette
  const neutralPalette = await payload.create({
    collection: 'color-palettes',
    data: {
      name: 'Neutrale Töne',
      type: 'neutral',
      description: 'Neutrale Grautöne für Text, Hintergründe und UI-Elemente.',
      colors: [
        {
          name: 'Weiß',
          shade: '100',
          hex: '#ffffff',
          usage: 'Primäre Hintergründe',
          contrastColor: '#040d1c',
        },
        {
          name: 'Grau 200',
          shade: '200',
          hex: '#f5f5f5',
          usage: 'Sekundäre Hintergründe',
          contrastColor: '#040d1c',
        },
        {
          name: 'Grau 400',
          shade: '400',
          hex: '#a3a3a3',
          usage: 'Deaktivierte Elemente',
          contrastColor: '#040d1c',
        },
        {
          name: 'Grau 600',
          shade: '600',
          hex: '#525252',
          usage: 'Sekundärer Text',
          contrastColor: '#ffffff',
        },
        {
          name: 'Schwarz',
          shade: '900',
          hex: '#171717',
          usage: 'Primärer Text',
          contrastColor: '#ffffff',
        },
      ],
      brand: brand.id,
    },
  })

  console.log(`✅ Created ${3} color palettes`)

  // ==========================================
  // 3. CREATE LOGO SETS
  // ==========================================
  console.log('Creating QuPiLs logo sets...')

  const primaryLogo = await payload.create({
    collection: 'logo-sets',
    data: {
      name: 'QuPiLs Logo – Primär (Farbig)',
      variant: 'primary',
      format: 'full-color',
      construction: {
        clearSpaceRatio: 0.5,
      },
      dimensions: {
        minimumSize: {
          width: 120,
          height: 40,
          unit: 'px',
        },
        aspectRatio: '3:1',
      },
      usage: {
        description: createRichText([
          'Das primäre Logo in Vollfarbe. Zu verwenden auf weißen oder sehr hellen Hintergründen.',
          'Das Logo vereint Seriösität, Standfestigkeit und Vielfalt.',
        ]),
        dos: [
          { rule: 'Auf einfachen, unverschmutzten Hintergründen verwenden' },
          { rule: 'Mindestabstand (Clear Space) von 0.5x Logohöhe einhalten' },
          { rule: 'In horizontaler Ausrichtung verwenden' },
        ],
        donts: [
          { rule: 'Nicht strecken oder verzerren' },
          { rule: 'Keine Farben ändern' },
          { rule: 'Nicht auf unruhigen Hintergründen platzieren' },
          { rule: 'Nicht unter Mindestgröße verkleinern' },
          { rule: 'Keine Effekte hinzufügen (Schatten, Glühen)' },
        ],
        backgroundColors: [
          { color: '#ffffff', name: 'Weiß' },
          { color: '#f5f5f5', name: 'Hellgrau' },
        ],
      },
      cobrandingGuidelines: createRichText([
        'Bei Co-Branding mit anderen Organisationen:',
        '• QuPiLs-Logo immer in gleicher Größe oder größer',
        '• Mindestabstand zwischen Logos: 2x Logohöhe',
        '• Bei Partnerlogos: Alphabetische Reihenfolge oder nach Bedeutung',
      ]),
      brand: brand.id,
    },
  })

  const monoLogo = await payload.create({
    collection: 'logo-sets',
    data: {
      name: 'QuPiLs Logo – Monochrom Schwarz',
      variant: 'monochrome',
      format: 'black',
      construction: {
        clearSpaceRatio: 0.5,
      },
      dimensions: {
        minimumSize: {
          width: 120,
          height: 40,
          unit: 'px',
        },
        aspectRatio: '3:1',
      },
      usage: {
        description: createRichText([
          'Monochrome Version in Schwarz. Für einfarbige Anwendungen wie Stempel, Fax oder eingeschränkte Druckumgebungen.',
        ]),
        donts: [
          { rule: 'Nicht auf dunklen Hintergründen verwenden' },
          { rule: 'Nur wenn Farbdruck nicht möglich' },
        ],
        backgroundColors: [{ color: '#ffffff', name: 'Weiß' }],
      },
      brand: brand.id,
    },
  })

  const monoWhiteLogo = await payload.create({
    collection: 'logo-sets',
    data: {
      name: 'QuPiLs Logo – Monochrom Weiß',
      variant: 'reversed',
      format: 'white',
      construction: {
        clearSpaceRatio: 0.5,
      },
      dimensions: {
        minimumSize: {
          width: 120,
          height: 40,
          unit: 'px',
        },
        aspectRatio: '3:1',
      },
      usage: {
        description: createRichText([
          'Monochrome Version in Weiß. Für dunkle Hintergründe wie Hessen-Blau oder fotografische Hintergründe.',
        ]),
        backgroundColors: [
          { color: '#3057a4', name: 'Hessen-Blau' },
          { color: '#040d1c', name: 'Mitternachts-Blau' },
          { color: '#171717', name: 'Schwarz' },
        ],
      },
      brand: brand.id,
    },
  })

  console.log(`✅ Created ${3} logo sets`)

  // ==========================================
  // 4. CREATE IMAGERY GUIDELINES
  // ==========================================
  console.log('Creating QuPiLs imagery guidelines...')

  const imageryGuidelines = await payload.create({
    collection: 'imagery-guidelines',
    data: {
      name: 'QuPiLs Bildsprache',
      overview: createRichText([
        'Die Bildsprache spielt eine zentrale Rolle in der Kommunikation von Markenwerten und -botschaften.',
        'Bilder sind nicht nur visuelle Elemente, sondern ein starkes Werkzeug, um Werte wie Gleichberechtigung und Diversität sichtbar zu machen.',
        'Bei der Darstellung von geschlechtlicher und ethnischer Vielfalt ist es wichtig, Bilder bewusst auszuwählen.',
      ]),
      photographyDirection: {
        style: createRichText([
          'Authentische, nicht gestellte Aufnahmen bevorzugen.',
          'Menschen in natürlichen Arbeits- und Interaktionssituationen.',
          'Professionell aber zugänglich – keine sterilen Stock-Fotos.',
        ]),
        lighting: createRichText([
          'Natürliches, weiches Licht bevorzugen.',
          'Warme, einladende Lichtstimmung.',
          'Keine harten Schatten oder überbelichteten Bereiche.',
        ]),
        colorGrading: createRichText([
          'Natürliche, leicht warme Farbgebung.',
          'Keine übertriebenen Filter.',
          'Hauttöne natürlich belassen.',
        ]),
        composition: createRichText([
          'Menschen im Vordergrund, keine anonymen Massenaufnahmen.',
          'Augenhöhe-Perspektive für Gleichstellung.',
          'Genügend Freiraum für Text-Overlays wo nötig.',
        ]),
        subjectGuidelines: createRichText([
          'Queere Menschen in professionellem Kontext.',
          'Teamarbeit und Zusammenarbeit.',
          'Öffentlicher Dienst / Büroumgebungen.',
          'Events und Vernetzungsveranstaltungen.',
        ]),
      },
      diversityGuidelines: {
        principles: [
          {
            title: 'Bewusste Vielfalt',
            description:
              'Bilder repräsentieren ein breites Spektrum von Identitäten – Geschlechter, Ethnien, Altersgruppen, Körperformen und Fähigkeiten.',
          },
          {
            title: 'Vermeidung von Stereotypen',
            description:
              'Keine Klischees oder Vorurteile verstärken. Authentische, respektvolle Darstellungen.',
          },
          {
            title: 'Keine Überrepräsentation',
            description: 'Keine Gruppe sollte überrepräsentiert oder unterrepräsentiert sein.',
          },
        ],
        guidelines: createRichText([
          'Wählen Sie Bilder, die die Individualität der abgebildeten Personen hervorheben.',
          'Lassen Sie ausgewählte Bilder von Personen aus den dargestellten Zielgruppen prüfen.',
          'Stimmen Sie die Bildsprache mit den begleitenden Texten ab.',
        ]),
        avoidList: [
          {
            item: 'Stereotype Darstellungen queerer Menschen',
            reason: 'Verstärkt Vorurteile statt sie abzubauen',
          },
          {
            item: 'Ausschließlich junge, schlanke Menschen',
            reason: 'Repräsentiert nicht die Vielfalt der Community',
          },
          {
            item: 'Tokenismus',
            reason: 'Eine einzelne diverse Person in einer homogenen Gruppe wirkt unecht',
          },
          {
            item: 'Übersexualisierte Darstellungen',
            reason: 'Nicht angemessen für professionellen Kontext',
          },
        ],
      },
      practicalTips: createRichText([
        'Nutzen Sie Filteroptionen in Bilddatenbanken für gezielte Suche nach unterrepräsentierten Gruppen.',
        'Verwenden Sie spezifische Suchbegriffe wie "diverse team office" oder "LGBTQ professional".',
        'Prüfen Sie Bilder auf versteckte Stereotypen.',
        'Eine sorgfältige Bildauswahl trägt dazu bei, dass sich alle Menschen in der Marke wiederfinden.',
      ]),
      imageSearchKeywords: [
        { keyword: 'diverse team meeting', notes: 'Für Team- und Besprechungsszenen' },
        { keyword: 'LGBTQ professional', notes: 'Für queere Repräsentation im Beruf' },
        { keyword: 'public sector office', notes: 'Für Behörden-/Büroumgebungen' },
        { keyword: 'inclusive workplace', notes: 'Für allgemeine Arbeitsplatzszenen' },
        { keyword: 'networking event professional', notes: 'Für Vernetzungs-Events' },
      ],
      brand: brand.id,
    },
  })

  console.log(`✅ Created imagery guidelines`)

  // ==========================================
  // 5. CREATE ICONOGRAPHY GUIDELINES
  // ==========================================
  console.log('Creating QuPiLs iconography guidelines...')

  const iconographyGuidelines = await payload.create({
    collection: 'iconography-guidelines',
    data: {
      name: 'QuPiLs Icons',
      style: 'outline',
      description: createRichText([
        'Icons unterstützen die visuelle Kommunikation und verbessern die Benutzerführung.',
        'Wir verwenden einen konsistenten, schlichten Outline-Stil.',
      ]),
      specifications: {
        strokeWidth: 1.5,
        cornerRadius: 2,
        gridSize: 24,
        padding: 2,
      },
      sizingScale: [
        { name: 'xs', size: 16, strokeWidth: 1.25, useCase: 'Inline mit Text, kleine Buttons' },
        { name: 'sm', size: 20, strokeWidth: 1.5, useCase: 'Standard-Buttons, Navigation' },
        { name: 'md', size: 24, strokeWidth: 1.5, useCase: 'Standard-Icons, Listen' },
        { name: 'lg', size: 32, strokeWidth: 2, useCase: 'Feature-Icons, Cards' },
        { name: 'xl', size: 48, strokeWidth: 2, useCase: 'Hero-Bereiche, große Darstellungen' },
      ],
      colorGuidelines: createRichText([
        'Icons in Hessen-Blau (#3057a4) für primäre Aktionen.',
        'Icons in Grau (#525252) für sekundäre oder informative Elemente.',
        'Icons in Weiß (#ffffff) auf dunklen Hintergründen.',
        'Regenbogenfarben nur für spezielle Pride-/Diversitäts-Kontexte.',
      ]),
      iconLibrary: {
        name: 'Tabler Icons',
        url: 'https://tabler.io/icons',
        license: 'MIT',
      },
      dos: [
        { rule: 'Einheitliche Strichstärke innerhalb eines Kontexts' },
        { rule: 'Icons zentriert in ihrem Container' },
        { rule: 'Genügend Abstand zu umgebenden Elementen' },
      ],
      donts: [
        { rule: 'Icons verzerren oder strecken' },
        { rule: 'Verschiedene Icon-Stile mischen' },
        { rule: 'Icons zu klein darstellen (unter 16px)' },
      ],
      brand: brand.id,
    },
  })

  console.log(`✅ Created iconography guidelines`)

  // ==========================================
  // 6. CREATE LAYOUT SYSTEM
  // ==========================================
  console.log('Creating QuPiLs layout system...')

  const layoutSystem = await payload.create({
    collection: 'layout-systems',
    data: {
      name: 'QuPiLs Layoutsystem',
      description: createRichText([
        'Einheitliches Layoutsystem für digitale Anwendungen, Print und Social Media.',
        'Basierend auf Spaltenrastern mit responsiven Breakpoints für Bildschirme.',
      ]),
      grids: [
        {
          name: 'Web Grid',
          medium: 'screen',
          width: 1440,
          height: 900,
          unit: 'px',
          columns: { count: 12, gutter: 24 },
          margins: { left: 48, right: 48 },
          maxContentWidth: 1280,
          breakpoints: [
            { name: 'Mobile', minWidth: 0, maxWidth: 639, columns: 4, gutter: 16, margin: 16 },
            { name: 'Tablet', minWidth: 640, maxWidth: 1023, columns: 8, gutter: 20, margin: 32 },
            {
              name: 'Desktop',
              minWidth: 1024,
              maxWidth: 1279,
              columns: 12,
              gutter: 24,
              margin: 48,
            },
            { name: 'Large Desktop', minWidth: 1280, columns: 12, gutter: 32, margin: 64 },
          ],
        },
        {
          name: 'A4 Hochformat',
          medium: 'print',
          width: 210,
          height: 297,
          unit: 'mm',
          columns: { count: 6, gutter: 5 },
          rows: { count: 8, gutter: 5 },
          margins: { top: 20, right: 15, bottom: 20, left: 15 },
          bleed: { top: 3, right: 3, bottom: 3, left: 3 },
          safeZone: { top: 5, right: 5, bottom: 5, left: 5 },
          baseline: { increment: 4.5, offset: 0 },
          zones: [
            { name: 'Logo', color: '#e11d48', colStart: 1, colSpan: 2, rowStart: 1, rowSpan: 1 },
            {
              name: 'Headline',
              color: '#2563eb',
              colStart: 1,
              colSpan: 6,
              rowStart: 2,
              rowSpan: 2,
            },
          ],
          notes: 'Druckdaten mit 3 mm Beschnitt und Schnittmarken anliefern.',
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
          zones: [{ name: 'Logo', color: '#e11d48', colStart: 1, colSpan: 1 }],
          notes: 'Oben und unten Bereiche für App-Oberfläche freihalten.',
        },
      ],
      spacingScale: [
        { name: 'xs', value: 4, unit: 'px', useCase: 'Interne Abstände, Icon-Padding' },
        { name: 'sm', value: 8, unit: 'px', useCase: 'Kleine Abstände zwischen Elementen' },
        { name: 'md', value: 16, unit: 'px', useCase: 'Standard-Abstände' },
        { name: 'lg', value: 24, unit: 'px', useCase: 'Sektions-Padding, Card-Abstände' },
        { name: 'xl', value: 32, unit: 'px', useCase: 'Große Sektions-Abstände' },
        { name: '2xl', value: 48, unit: 'px', useCase: 'Sektions-Trenner' },
        { name: '3xl', value: 64, unit: 'px', useCase: 'Hero-Bereiche, Seitenränder' },
      ],
      compositionRules: createRichText([
        'Inhalte linksbündig ausrichten (außer in zentrierten Hero-Bereichen).',
        'Visuelle Hierarchie durch Größe, Gewicht und Weißraum.',
        'Maximal 3 Hierarchie-Ebenen pro Sektion.',
      ]),
      whiteSpaceGuidelines: createRichText([
        'Großzügiger Weißraum für Klarheit und Lesbarkeit.',
        'Mindestens 24px zwischen unabhängigen Elementen.',
        'Zusammengehörige Elemente näher gruppieren.',
      ]),
      brand: brand.id,
    },
  })

  console.log(`✅ Created layout system`)

  // ==========================================
  // 7. CREATE DOWNLOADABLE ASSETS
  // ==========================================
  console.log('Creating QuPiLs downloadable assets...')

  const emailSignatureAsset = await payload.create({
    collection: 'downloadable-assets',
    data: {
      name: 'E-Mail-Signatur',
      type: 'email-signature',
      description: createRichText([
        'Standard E-Mail-Signatur für QuPiLs-Mitglieder.',
        'Enthält Name, Funktion und Kontaktdaten im einheitlichen Design.',
      ]),
      outputType: ['digital-screen'],
      specifications: {
        dimensions: { width: 600, height: 150, unit: 'px' },
        colorMode: 'rgb',
      },
      usageGuidelines: createRichText([
        'Für alle offiziellen E-Mails im Namen von QuPiLs verwenden.',
        'Private E-Mail-Adressen können, müssen aber nicht verwendet werden.',
        'Name und Funktion sind anpassbar, Logo und Farbgebung bleiben fest.',
      ]),
      versioning: {
        version: '1.0',
        lastUpdated: new Date().toISOString(),
        changelog: 'Initiale Version der E-Mail-Signatur',
      },
      license: {
        usageScope: 'internal-only',
        approvalRequired: false,
        restrictions: 'Nur für offizielle QuPiLs-Kommunikation',
      },
      brand: brand.id,
    },
  })

  const businessCardAsset = await payload.create({
    collection: 'downloadable-assets',
    data: {
      name: 'Visitenkarte Standard',
      type: 'business-card',
      description: createRichText([
        'Offizielle Visitenkarte für QuPiLs-Mitglieder.',
        'Zweiseitiges Design mit Logo auf der Vorderseite und Kontaktdaten auf der Rückseite.',
      ]),
      outputType: ['print-professional'],
      specifications: {
        dimensions: { width: 85, height: 55, unit: 'mm' },
        bleed: '3mm',
        safeZone: '5mm',
        colorMode: 'cmyk',
        resolution: '300 DPI',
      },
      usageGuidelines: createRichText([
        'Bei einer professionellen Druckerei in Auftrag geben.',
        'Nur die Kontaktdaten-Felder anpassen.',
        'Logo, Farben und Schriften nicht verändern.',
      ]),
      versioning: {
        version: '2.1',
        lastUpdated: new Date().toISOString(),
        changelog: 'Aktualisiertes Logo und neue Farbpalette',
      },
      license: {
        usageScope: 'internal-only',
        approvalRequired: false,
        restrictions: 'Nur für aktive QuPiLs-Mitglieder',
      },
      brand: brand.id,
    },
  })

  const socialMediaAsset = await payload.create({
    collection: 'downloadable-assets',
    data: {
      name: 'Instagram Post – Quadrat',
      type: 'social-media',
      description: createRichText([
        'Standard-Template für Instagram-Posts.',
        'Quadratisches Format für optimale Darstellung im Feed.',
      ]),
      outputType: ['digital-screen', 'web'],
      specifications: {
        dimensions: { width: 1080, height: 1080, unit: 'px' },
        colorMode: 'rgb',
        resolution: '72 DPI',
      },
      socialMediaSpecs: {
        platform: ['instagram-post'],
        aspectRatio: '1:1',
      },
      usageGuidelines: createRichText([
        'Headline und Subline können angepasst werden.',
        'Logo-Position (unten rechts) nicht verändern.',
        'Hintergrundbilder müssen diverse Personen zeigen.',
      ]),
      versioning: {
        version: '1.2',
        lastUpdated: new Date().toISOString(),
        changelog: 'Neue Schriftgrößen für bessere Lesbarkeit',
      },
      license: {
        usageScope: 'public',
        approvalRequired: true,
        restrictions: 'Inhalt vor Veröffentlichung prüfen lassen',
      },
      brand: brand.id,
    },
  })

  const presentationAsset = await payload.create({
    collection: 'downloadable-assets',
    data: {
      name: 'PowerPoint Präsentation – Standard',
      type: 'presentation',
      description: createRichText([
        'Offizielle Präsentationsvorlage für QuPiLs.',
        'Enthält Titelfolie, Inhaltsfolien und Abschlussfolie im Corporate Design.',
      ]),
      outputType: ['digital-screen'],
      specifications: {
        dimensions: { width: 1920, height: 1080, unit: 'px' },
        colorMode: 'rgb',
      },
      usageGuidelines: createRichText([
        'Für Vorträge, Workshops und offizielle Präsentationen.',
        'Folien-Master nicht verändern.',
        'Neue Inhaltsfolien aus den vorgegebenen Layouts erstellen.',
      ]),
      versioning: {
        version: '3.0',
        lastUpdated: new Date().toISOString(),
        changelog: 'Komplett überarbeitetes Design mit neuen Folien-Layouts',
      },
      license: {
        usageScope: 'partners',
        approvalRequired: false,
        territories: ['dach'],
        restrictions: 'Externe Nutzung nur mit QuPiLs-Bezug',
      },
      brand: brand.id,
    },
  })

  const letterheadAsset = await payload.create({
    collection: 'downloadable-assets',
    data: {
      name: 'Briefbogen A4',
      type: 'letterhead',
      description: createRichText([
        'Offizieller Briefbogen für schriftliche Korrespondenz.',
        'Enthält Logo-Platzierung, Kopf- und Fußzeile.',
      ]),
      outputType: ['print-professional', 'print-office'],
      specifications: {
        dimensions: { width: 210, height: 297, unit: 'mm' },
        bleed: '0mm',
        safeZone: '15mm',
        colorMode: 'cmyk',
        resolution: '300 DPI',
      },
      usageGuidelines: createRichText([
        'Für offizielle Briefe und Dokumente.',
        'Absender und Empfänger in den vorgesehenen Bereichen eintragen.',
        'Kann auch auf normalem Bürodrucker verwendet werden.',
      ]),
      versioning: {
        version: '1.5',
        lastUpdated: new Date().toISOString(),
        changelog: 'Fußzeile mit aktualisierten Kontaktdaten',
      },
      license: {
        usageScope: 'internal-only',
        approvalRequired: false,
      },
      brand: brand.id,
    },
  })

  console.log(`✅ Created ${5} downloadable assets`)

  // ==========================================
  // 7. CREATE COMPONENT LIBRARIES
  // ==========================================
  console.log('Creating component library entries...')

  await payload.create({
    collection: 'component-libraries',
    data: {
      name: 'Hessen-Blau Header',
      brand: brand.id,
      category: 'header',
      description: 'Standard header bar with brand colors for internal documents',
      canvasData: {
        type: 'group',
        objects: [
          {
            type: 'rect',
            left: 0,
            top: 0,
            width: 800,
            height: 80,
            fill: '#3057a4',
            name: 'header-bg',
          },
          {
            type: 'text',
            left: 24,
            top: 24,
            text: 'Titel hier eingeben',
            fontSize: 28,
            fontFamily: 'Inter',
            fill: '#ffffff',
            name: 'header-title',
          },
        ],
      },
      overridableFields: [{ objectId: 'header-title', allowedProperties: ['text', 'fontSize'] }],
    },
  })

  await payload.create({
    collection: 'component-libraries',
    data: {
      name: 'Hessen-Blau Footer',
      brand: brand.id,
      category: 'footer',
      description: 'Standard footer with contact info placeholder',
      canvasData: {
        type: 'group',
        objects: [
          {
            type: 'rect',
            left: 0,
            top: 0,
            width: 800,
            height: 60,
            fill: '#0f203e',
            name: 'footer-bg',
          },
          {
            type: 'text',
            left: 24,
            top: 18,
            text: 'QuPiLs – Queer Professionals im Landesdienst',
            fontSize: 14,
            fontFamily: 'Inter',
            fill: '#CBD5E8',
            name: 'footer-text',
          },
        ],
      },
      overridableFields: [{ objectId: 'footer-text', allowedProperties: ['text'] }],
    },
  })

  await payload.create({
    collection: 'component-libraries',
    data: {
      name: 'Regenbogen-Akzent',
      brand: brand.id,
      category: 'custom',
      description: 'Rainbow accent bar for pride-themed materials',
      canvasData: {
        type: 'group',
        objects: [
          {
            type: 'rect',
            left: 0,
            top: 0,
            width: 160,
            height: 8,
            fill: '#e30a13',
            name: 'bar-red',
          },
          {
            type: 'rect',
            left: 160,
            top: 0,
            width: 160,
            height: 8,
            fill: '#f28b1a',
            name: 'bar-orange',
          },
          {
            type: 'rect',
            left: 320,
            top: 0,
            width: 160,
            height: 8,
            fill: '#fdeb1d',
            name: 'bar-yellow',
          },
          {
            type: 'rect',
            left: 480,
            top: 0,
            width: 160,
            height: 8,
            fill: '#088236',
            name: 'bar-green',
          },
          {
            type: 'rect',
            left: 640,
            top: 0,
            width: 160,
            height: 8,
            fill: '#3057a4',
            name: 'bar-blue',
          },
        ],
      },
      overridableFields: [],
    },
  })

  await payload.create({
    collection: 'component-libraries',
    data: {
      name: 'Social-Media CTA',
      brand: brand.id,
      category: 'social',
      description: 'Call-to-action button for social media graphics',
      canvasData: {
        type: 'group',
        objects: [
          {
            type: 'rect',
            left: 0,
            top: 0,
            width: 220,
            height: 48,
            rx: 8,
            ry: 8,
            fill: '#3057a4',
            name: 'cta-bg',
          },
          {
            type: 'text',
            left: 24,
            top: 12,
            text: 'Mehr erfahren',
            fontSize: 18,
            fontFamily: 'Inter',
            fill: '#ffffff',
            fontWeight: 'bold',
            name: 'cta-text',
          },
        ],
      },
      overridableFields: [
        { objectId: 'cta-text', allowedProperties: ['text', 'fontSize'] },
        { objectId: 'cta-bg', allowedProperties: ['fill'] },
      ],
    },
  })

  console.log('✅ Created 4 component library entries')

  // ==========================================
  // SUMMARY
  // ==========================================
  console.log('')
  console.log('🏳️‍🌈 QuPiLs Brand Data Seeded Successfully!')
  console.log('================================================')
  console.log(`Brand: ${brand.name}`)
  console.log(`Color Palettes: 3 (Hessen-Blau, Regenbogen, Neutral)`)
  console.log(`Logo Sets: 3 (Primär, Mono Schwarz, Mono Weiß)`)
  console.log(`Imagery Guidelines: 1`)
  console.log(`Iconography Guidelines: 1`)
  console.log(`Layout System: 1`)
  console.log(
    `Downloadable Assets: 5 (Visitenkarte, Briefbogen, Signatur, Präsentation, Social Media)`,
  )
  console.log(`Component Libraries: 4 (Header, Footer, Regenbogen-Akzent, Social CTA)`)
  console.log('================================================')

  process.exit(0)
}

seedQuPiLs().catch((err) => {
  console.error('❌ Seed failed:', err)
  process.exit(1)
})
