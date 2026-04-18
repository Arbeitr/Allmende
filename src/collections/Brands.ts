import type { Access, CollectionConfig, Where } from 'payload'

/**
 * Brand read access control:
 * - Admin: all brands
 * - Creator: public + unlisted + brands they are a member of
 * - Viewer: public + unlisted
 * - Anonymous: public only
 */
const readAccess: Access = async ({ req }) => {
  const { user } = req
  // Admin sees everything
  if (user?.role === 'admin') return true

  // Creator sees public + unlisted + private brands they are a member of
  if (user?.role === 'creator') {
    // First get private brands where user is a member (separate query to avoid JOIN issues)
    const memberBrands = await req.payload.find({
      collection: 'brands',
      where: {
        and: [
          { accessLevel: { equals: 'private' } },
          { members: { equals: user.id } },
        ],
      },
      limit: 0,
      depth: 0,
      select: { name: true },
      overrideAccess: true,
    })
    const memberBrandIds = memberBrands.docs.map((b) => b.id)

    if (memberBrandIds.length > 0) {
      return {
        or: [
          { accessLevel: { in: ['public', 'unlisted'] } },
          { id: { in: memberBrandIds } },
        ],
      } as Where
    }

    return { accessLevel: { in: ['public', 'unlisted'] } } as Where
  }

  // Viewer (authenticated) sees public + unlisted
  if (user) {
    return { accessLevel: { in: ['public', 'unlisted'] } } as Where
  }

  // Anonymous sees only public brands
  return { accessLevel: { equals: 'public' } } as Where
}

// Helper function to generate URL-friendly slugs
function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[äöüß]/g, (char) => {
      const map: Record<string, string> = { ä: 'ae', ö: 'oe', ü: 'ue', ß: 'ss' }
      return map[char] || char
    })
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

export const Brands: CollectionConfig = {
  slug: 'brands',
  admin: {
    useAsTitle: 'name',
    description: 'Core brand identity configuration',
  },
  access: {
    read: readAccess,
    create: ({ req }) => req.user?.role === 'admin',
    update: ({ req }) => req.user?.role === 'admin',
    delete: ({ req }) => req.user?.role === 'admin',
  },
  hooks: {
    beforeChange: [
      ({ data, operation }) => {
        // Auto-generate slug from name if not provided
        if (
          data &&
          (operation === 'create' || (operation === 'update' && data.name && !data.slug))
        ) {
          if (data.name && !data.slug) {
            data.slug = slugify(data.name)
          }
        }
        return data
      },
    ],
  },
  fields: [
    {
      name: 'name',
      type: 'text',
      required: true,
      label: 'Brand Name',
    },
    {
      name: 'slug',
      type: 'text',
      label: 'URL Slug',
      unique: true,
      index: true,
      admin: {
        position: 'sidebar',
        description: 'Auto-generated from name. Used in URLs like /brand/[slug]',
      },
    },
    {
      name: 'accessLevel',
      type: 'select',
      required: true,
      defaultValue: 'public',
      label: 'Access Level',
      options: [
        { label: 'Public (listed & accessible)', value: 'public' },
        { label: 'Unlisted (URL-only, not listed)', value: 'unlisted' },
        { label: 'Private (members only)', value: 'private' },
      ],
      admin: {
        position: 'sidebar',
        description: 'Controls who can see this brand in listings and via direct URL',
      },
      access: {
        update: ({ req }) => req.user?.role === 'admin',
      },
    },
    {
      name: 'members',
      type: 'relationship',
      relationTo: 'users',
      hasMany: true,
      label: 'Members',
      admin: {
        position: 'sidebar',
        description: 'Users with access to this brand (relevant for private/unlisted brands)',
      },
      access: {
        update: ({ req }) => req.user?.role === 'admin',
      },
    },
    {
      name: 'tagline',
      type: 'text',
      label: 'Tagline',
    },
    {
      name: 'description',
      type: 'textarea',
      label: 'Brand Description',
    },
    {
      name: 'logo',
      type: 'group',
      label: 'Logos',
      fields: [
        {
          name: 'primary',
          type: 'upload',
          relationTo: 'media',
          label: 'Primary Logo',
        },
        {
          name: 'secondary',
          type: 'upload',
          relationTo: 'media',
          label: 'Secondary Logo',
        },
        {
          name: 'icon',
          type: 'upload',
          relationTo: 'media',
          label: 'Icon / Favicon',
        },
        {
          name: 'logomark',
          type: 'upload',
          relationTo: 'media',
          label: 'Logomark (Symbol only)',
        },
      ],
    },
    {
      name: 'mission',
      type: 'richText',
      label: 'Mission Statement',
    },
    {
      name: 'values',
      type: 'array',
      label: 'Brand Values',
      fields: [
        {
          name: 'title',
          type: 'text',
          required: true,
        },
        {
          name: 'description',
          type: 'textarea',
        },
        {
          name: 'icon',
          type: 'text',
          admin: {
            description: 'Tabler icon name (e.g., "heart", "star")',
          },
        },
      ],
    },
    // ==========================================
    // BRAND IDENTITY (Strategy & Foundations)
    // ==========================================
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Identität',
          description: 'Strategische Markenidentität und Positionierung',
          fields: [
            {
              name: 'vision',
              type: 'richText',
              label: 'Vision',
              admin: {
                description: 'Langfristige, inspirierende Zukunftsvision der Marke',
              },
            },
            {
              name: 'selfUnderstanding',
              type: 'richText',
              label: 'Selbstverständnis',
              admin: {
                description: 'Wie die Marke sich selbst definiert und versteht',
              },
            },
            {
              name: 'targetAudience',
              type: 'richText',
              label: 'Zielgruppe',
              admin: {
                description: 'Detaillierte Beschreibung der Kernzielgruppen',
              },
            },
            {
              name: 'goals',
              type: 'array',
              label: 'Ziele',
              admin: {
                description: 'Strategische Markenziele',
              },
              fields: [
                {
                  name: 'title',
                  type: 'text',
                  required: true,
                  label: 'Ziel',
                },
                {
                  name: 'description',
                  type: 'textarea',
                  label: 'Beschreibung',
                },
              ],
            },
            {
              name: 'brandPromise',
              type: 'richText',
              label: 'Markenversprechen',
              admin: {
                description: 'Das zentrale Versprechen an die Zielgruppe',
              },
            },
            {
              name: 'positioningStatement',
              type: 'richText',
              label: 'Positionierung',
              admin: {
                description: 'Wie die Marke im Vergleich zu anderen wahrgenommen werden soll',
              },
            },
            {
              name: 'uniqueValueProposition',
              type: 'richText',
              label: 'Alleinstellungsmerkmal (UVP)',
              admin: {
                description: 'Was die Marke einzigartig und besser macht',
              },
            },
            {
              name: 'brandStory',
              type: 'richText',
              label: 'Markengeschichte',
              admin: {
                description: 'Herkunft, Entwicklung und Purpose-Narrativ',
              },
            },
            {
              name: 'brandEssence',
              type: 'text',
              label: 'Markenessenz',
              admin: {
                description: 'Ein einzelnes Wort oder kurzer Satz, der den Markenkern erfasst',
              },
            },
            {
              name: 'taglines',
              type: 'array',
              label: 'Taglines / Slogans',
              fields: [
                {
                  name: 'tagline',
                  type: 'text',
                  required: true,
                  label: 'Tagline',
                },
                {
                  name: 'context',
                  type: 'select',
                  label: 'Kontext',
                  options: [
                    { label: 'Primär', value: 'primary' },
                    { label: 'Sekundär', value: 'secondary' },
                    { label: 'Kampagne', value: 'campaign' },
                  ],
                },
                {
                  name: 'usage',
                  type: 'textarea',
                  label: 'Verwendung',
                },
              ],
            },
          ],
        },
        {
          label: 'Kommunikation',
          description: 'Verbale Identität, Tonalität und Sprachrichtlinien',
          fields: [
            {
              name: 'tonalityMatrix',
              type: 'array',
              label: 'Tonalitätsmatrix',
              admin: {
                description: 'Kontextabhängige Kommunikationsregeln',
              },
              fields: [
                {
                  name: 'context',
                  type: 'select',
                  required: true,
                  label: 'Kontext',
                  options: [
                    { label: 'Behördliche Kommunikation', value: 'behoerdlich' },
                    { label: 'Interner Austausch', value: 'intern' },
                    { label: 'Public Outreach', value: 'public-outreach' },
                  ],
                },
                {
                  name: 'addressForm',
                  type: 'select',
                  required: true,
                  label: 'Anredeform',
                  options: [
                    { label: 'Sie-Form (formell)', value: 'sie' },
                    { label: 'Du-Form (informell)', value: 'du' },
                    { label: 'Hybridform', value: 'hybrid' },
                  ],
                },
                {
                  name: 'genderingApproach',
                  type: 'select',
                  required: true,
                  label: 'Gendern',
                  options: [
                    { label: 'Gender-Stern (*)', value: 'gender-star' },
                    { label: 'Gender-Doppelpunkt (:)', value: 'gender-colon' },
                    { label: 'Neutrale Formulierungen', value: 'neutral' },
                    { label: 'Gendern vermeiden', value: 'avoid' },
                  ],
                },
                {
                  name: 'rules',
                  type: 'richText',
                  label: 'Regeln & Beispiele',
                },
              ],
            },
            {
              name: 'personality',
              type: 'array',
              label: 'Markenpersönlichkeit',
              admin: {
                description: 'Charaktereigenschaften der Marke (und was sie NICHT ist)',
              },
              fields: [
                {
                  name: 'trait',
                  type: 'text',
                  required: true,
                  label: 'Eigenschaft',
                  admin: {
                    description: 'z.B. "seriös", "dynamisch", "elegant"',
                  },
                },
                {
                  name: 'description',
                  type: 'textarea',
                  label: 'Beschreibung',
                },
                {
                  name: 'isNot',
                  type: 'checkbox',
                  label: 'Was die Marke NICHT ist',
                  defaultValue: false,
                  admin: {
                    description: 'Aktivieren für "Anti-Eigenschaften"',
                  },
                },
              ],
            },
            {
              name: 'voiceAttributes',
              type: 'array',
              label: 'Stimmenattribute',
              admin: {
                description: '3-5 Adjektive, die die Markenstimme definieren',
              },
              fields: [
                {
                  name: 'attribute',
                  type: 'text',
                  required: true,
                  label: 'Attribut',
                  admin: {
                    description: 'z.B. "selbstbewusst", "warm", "kompetent"',
                  },
                },
              ],
            },
            {
              name: 'languageGuidelines',
              type: 'richText',
              label: 'Sprachrichtlinien',
              admin: {
                description: 'Allgemeine Schreibstil- und Wortwahl-Richtlinien',
              },
            },
            {
              name: 'internalCommunication',
              type: 'richText',
              label: 'Interne Kommunikation',
              admin: {
                description: 'Regeln für die Kommunikation innerhalb des Netzwerks',
              },
            },
            {
              name: 'externalCommunication',
              type: 'richText',
              label: 'Externe Kommunikation',
              admin: {
                description: 'Regeln für die öffentliche Kommunikation',
              },
            },
            {
              name: 'terminologyGlossary',
              type: 'array',
              label: 'Begriffsglossar',
              admin: {
                description: 'Markenspezifische Begriffe und Definitionen',
              },
              fields: [
                {
                  name: 'term',
                  type: 'text',
                  required: true,
                  label: 'Begriff',
                },
                {
                  name: 'definition',
                  type: 'textarea',
                  required: true,
                  label: 'Definition',
                },
              ],
            },
            {
              name: 'nameUsage',
              type: 'richText',
              label: 'Namensverwendung',
              admin: {
                description:
                  'Regeln für Schreibweise des Markennamens (z.B. "QuPiLs" statt "Qupils")',
              },
            },
            {
              name: 'boilerplateCopy',
              type: 'richText',
              label: 'Standardtexte',
              admin: {
                description: 'Standard-"Über uns"-Absätze und offizielle Beschreibungen',
              },
            },
          ],
        },
        {
          label: 'Barrierefreiheit',
          description: 'Richtlinien für barrierefreie Markenanwendung',
          fields: [
            {
              name: 'colorContrastNotes',
              type: 'richText',
              label: 'Farbkontrast-Richtlinien',
              admin: {
                description: 'WCAG-konforme Kontrastanforderungen',
              },
            },
            {
              name: 'fontAccessibility',
              type: 'richText',
              label: 'Schriftbarrierefreiheit',
              admin: {
                description: 'Mindestgrößen, lesbare Schriftarten',
              },
            },
            {
              name: 'altTextGuidelines',
              type: 'richText',
              label: 'Alt-Text-Richtlinien',
              admin: {
                description: 'Standards für Bildbeschreibungen',
              },
            },
            {
              name: 'inclusiveImageryNotes',
              type: 'richText',
              label: 'Inklusive Bildsprache',
              admin: {
                description: 'Richtlinien für diverse Repräsentation',
              },
            },
          ],
        },
        {
          label: 'Governance',
          description: 'Markenmanagement und Kontaktinformationen',
          fields: [
            {
              name: 'brandContact',
              type: 'group',
              label: 'Markenkontakt',
              fields: [
                {
                  name: 'name',
                  type: 'text',
                  label: 'Ansprechpartner',
                },
                {
                  name: 'email',
                  type: 'email',
                  label: 'E-Mail',
                },
                {
                  name: 'department',
                  type: 'text',
                  label: 'Abteilung',
                },
              ],
            },
            {
              name: 'usageRights',
              type: 'richText',
              label: 'Nutzungsrechte',
              admin: {
                description: 'Lizenzierung und Copyright-Informationen',
              },
            },
            {
              name: 'lastReviewed',
              type: 'date',
              label: 'Letzte Überprüfung',
              admin: {
                description: 'Datum der letzten Guideline-Überprüfung',
              },
            },
          ],
        },
      ],
    },
  ],
}
