import type { Access, CollectionConfig, Where } from 'payload'
import { appendCopyOnDuplicate } from '@/lib/hooks/appendCopyOnDuplicate'
import { syncMediaBrandFromSelf } from '@/lib/hooks/syncMediaBrand'
import { logActivity } from '@/lib/activity-log'
import { isCreatorOrAbove, isSubAdminOrAbove, isSuperAdmin } from '@/lib/access/roles'
import { getMemberBrandIds } from '@/lib/access/brand-access'
import { createLogger } from '@/lib/logger'

const log = createLogger('brands')

/** Curated icon options for start page CTA buttons and quick links */
const startPageIconOptions = [
  { label: 'Template', value: 'template' },
  { label: 'Book', value: 'book' },
  { label: 'Palette', value: 'palette' },
  { label: 'Download', value: 'download' },
  { label: 'Link', value: 'link' },
  { label: 'Home', value: 'home' },
  { label: 'Mail', value: 'mail' },
  { label: 'Photo', value: 'photo' },
  { label: 'File', value: 'file-text' },
  { label: 'Star', value: 'star' },
  { label: 'Heart', value: 'heart' },
  { label: 'Settings', value: 'settings' },
  { label: 'User', value: 'user' },
  { label: 'Search', value: 'search' },
  { label: 'Calendar', value: 'calendar' },
  { label: 'Message', value: 'message' },
  { label: 'Bell', value: 'bell' },
  { label: 'Globe', value: 'globe' },
  { label: 'Rocket', value: 'rocket' },
  { label: 'Brush', value: 'brush' },
  { label: 'Layout', value: 'layout' },
  { label: 'Folder', value: 'folder' },
  { label: 'Shield', value: 'shield' },
  { label: 'Bulb', value: 'bulb' },
  { label: 'Arrow Right', value: 'arrow-right' },
]

/**
 * Brand read access control:
 * - Admin: all brands
 * - Authenticated (any other role): public + brands they are a member of + unlisted brands that
 *   are not restricted to members (`unlistedMembersOnly`)
 * - Anonymous: public only
 */
const readAccess: Access = async ({ req }) => {
  const { user } = req
  if (isSuperAdmin(user)) return true

  // yunohost_setup role has no access until TOTP setup is complete
  if (user?.role === 'yunohost_setup') return false

  if (user) {
    const memberBrandIds = await getMemberBrandIds(req)

    const clauses: Where[] = [
      { accessLevel: { equals: 'public' } },
      {
        and: [
          { accessLevel: { equals: 'unlisted' } },
          { unlistedMembersOnly: { not_equals: true } },
        ],
      },
    ]
    if (memberBrandIds.length > 0) clauses.push({ id: { in: memberBrandIds } })

    return { or: clauses } as Where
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
    components: {
      beforeList: ['/components/admin/BrandImportLink#BrandImportLink'],
    },
  },
  access: {
    read: readAccess,
    create: ({ req }) => isSubAdminOrAbove(req.user),
    update: async ({ req }) => {
      if (isSuperAdmin(req.user)) return true
      if (!isSubAdminOrAbove(req.user)) return false
      const memberBrandIds = await getMemberBrandIds(req)
      if (memberBrandIds.length === 0) return false
      return { id: { in: memberBrandIds } } as Where
    },
    delete: ({ req }) => {
      if (!req.user) return false
      if (isSuperAdmin(req.user)) return true
      if (isCreatorOrAbove(req.user)) return { createdBy: { equals: req.user.id } }
      return false
    },
  },
  hooks: {
    beforeChange: [
      ({ data, operation, req }) => {
        if (operation === 'create' && req.user) {
          data.createdBy = req.user.id
          // Non-admin creators would otherwise lose access to their own private brand
          if (!isSuperAdmin(req.user)) {
            const members = ((data.members ?? []) as (number | { id: number })[]).map((m) =>
              typeof m === 'object' ? m.id : m,
            )
            if (!members.includes(req.user.id)) data.members = [...members, req.user.id]
          }
        }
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
    afterChange: [
      syncMediaBrandFromSelf,
      async ({ doc, operation, req }) => {
        await logActivity(req, {
          action: operation === 'create' ? 'create' : 'update',
          collection: 'brands',
          documentId: doc.id,
          summary: `Brand "${doc.name}" ${operation === 'create' ? 'created' : 'updated'}`,
        })
        return doc
      },
    ],
    afterDelete: [
      async ({ req, id, doc, context }) => {
        // Guard against recursive hook triggers
        if (context.skipBrandCascade) return

        const cascadeContext = { ...context, skipBrandCascade: true }

        // Cascade delete all brand-owned data.
        // Order matters: delete user-creations first (they reference templates),
        // then templates, then remaining brand assets.
        try {
          // 1. Find all templates owned by this brand (needed to cascade user-creations)
          const templates = await req.payload.find({
            collection: 'templates',
            where: { brand: { equals: id } },
            depth: 0,
            limit: 0,
            req,
          })

          // 2. Delete user-creations that reference any of those templates
          if (templates.docs.length > 0) {
            const templateIds = templates.docs.map((t) => t.id)
            await req.payload.delete({
              collection: 'user-creations',
              where: { template: { in: templateIds } },
              context: cascadeContext,
              req,
            })
          }

          // 3. Delete all remaining collections in parallel
          await Promise.all([
            req.payload.delete({
              collection: 'templates',
              where: { brand: { equals: id } },
              context: cascadeContext,
              req,
            }),
            req.payload.delete({
              collection: 'color-palettes',
              where: { brand: { equals: id } },
              context: cascadeContext,
              req,
            }),
            req.payload.delete({
              collection: 'typography-specs',
              where: { brand: { equals: id } },
              context: cascadeContext,
              req,
            }),
            req.payload.delete({
              collection: 'logo-sets',
              where: { brand: { equals: id } },
              context: cascadeContext,
              req,
            }),
            req.payload.delete({
              collection: 'iconography-guidelines',
              where: { brand: { equals: id } },
              context: cascadeContext,
              req,
            }),
            req.payload.delete({
              collection: 'imagery-guidelines',
              where: { brand: { equals: id } },
              context: cascadeContext,
              req,
            }),
            req.payload.delete({
              collection: 'layout-systems',
              where: { brand: { equals: id } },
              context: cascadeContext,
              req,
            }),
            req.payload.delete({
              collection: 'component-libraries',
              where: { brand: { equals: id } },
              context: cascadeContext,
              req,
            }),
            req.payload.delete({
              collection: 'downloadable-assets',
              where: { brand: { equals: id } },
              context: cascadeContext,
              req,
            }),
            req.payload.delete({
              collection: 'guidelines',
              where: { brand: { equals: id } },
              context: cascadeContext,
              req,
            }),
          ])
        } catch (error) {
          log.error({ err: error, id }, 'Failed to cascade-delete related data for brand')
        }

        await logActivity(req, {
          action: 'delete',
          collection: 'brands',
          documentId: id,
          summary: `Brand "${(doc as Record<string, unknown>)?.name ?? id}" deleted`,
        })
      },
    ],
  },
  fields: [
    {
      name: 'name',
      type: 'text',
      required: true,
      hooks: { beforeDuplicate: [appendCopyOnDuplicate] },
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
        update: ({ req }) => isSuperAdmin(req.user),
      },
    },
    {
      name: 'unlistedMembersOnly',
      type: 'checkbox',
      defaultValue: true,
      label: 'Hide from non-members',
      admin: {
        position: 'sidebar',
        condition: (data) => data?.accessLevel === 'unlisted',
        description:
          'Logged-in users who are not members (and not admins) will not see this brand in the portal or admin. The direct link keeps working.',
      },
      access: {
        update: ({ req }) => isSuperAdmin(req.user),
      },
    },
    {
      name: 'pageVisibility',
      type: 'group',
      label: 'Page Visibility',
      admin: {
        position: 'sidebar',
        description: 'Hide specific brand pages from anonymous (non-logged-in) visitors',
      },
      fields: [
        {
          name: 'identityPrivate',
          type: 'checkbox',
          label: 'Hide Identity page',
          defaultValue: false,
          access: {
            update: ({ req }) => isCreatorOrAbove(req.user),
          },
        },
        {
          name: 'voicePrivate',
          type: 'checkbox',
          label: 'Hide Voice & Tone page',
          defaultValue: false,
          access: {
            update: ({ req }) => isCreatorOrAbove(req.user),
          },
        },
        {
          name: 'accessibilityPrivate',
          type: 'checkbox',
          label: 'Hide Accessibility page',
          defaultValue: false,
          access: {
            update: ({ req }) => isCreatorOrAbove(req.user),
          },
        },
        {
          name: 'governancePrivate',
          type: 'checkbox',
          label: 'Hide Governance section',
          defaultValue: false,
          access: {
            update: ({ req }) => isCreatorOrAbove(req.user),
          },
        },
      ],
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
        update: ({ req }) => isSuperAdmin(req.user),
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
                  'Regeln für Schreibweise des Markennamens (z.B. "Grünhof" statt "Gruenhof")',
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
        {
          label: { en: 'Start Page', de: 'Startseite' },
          description: {
            en: 'Configure the brand-specific start page displayed at /',
            de: 'Konfiguration der markenspezifischen Startseite unter /',
          },
          fields: [
            // ---- Hero Section ----
            {
              name: 'startPageHero',
              type: 'group',
              label: { en: 'Hero Section', de: 'Hero-Bereich' },
              access: {
                update: ({ req }) => isCreatorOrAbove(req.user),
              },
              fields: [
                {
                  name: 'enabled',
                  type: 'checkbox',
                  label: { en: 'Enabled', de: 'Aktiviert' },
                  defaultValue: true,
                },
                {
                  name: 'title',
                  type: 'text',
                  label: { en: 'Title', de: 'Titel' },
                  admin: {
                    description: {
                      en: 'Override hero title. Falls back to brand name if empty.',
                      de: 'Hero-Titel überschreiben. Fällt auf Markennamen zurück wenn leer.',
                    },
                  },
                },
                {
                  name: 'subtitle',
                  type: 'textarea',
                  label: { en: 'Subtitle', de: 'Untertitel' },
                  admin: {
                    description: {
                      en: 'Override hero subtitle. Falls back to brand tagline if empty.',
                      de: 'Untertitel überschreiben. Fällt auf Tagline zurück wenn leer.',
                    },
                  },
                },
                {
                  name: 'backgroundType',
                  type: 'select',
                  label: { en: 'Background Type', de: 'Hintergrundtyp' },
                  defaultValue: 'default',
                  options: [
                    { label: { en: 'Default', de: 'Standard' }, value: 'default' },
                    { label: { en: 'Color', de: 'Farbe' }, value: 'color' },
                    { label: { en: 'Image', de: 'Bild' }, value: 'image' },
                  ],
                },
                {
                  name: 'backgroundColor',
                  type: 'text',
                  label: { en: 'Background Color', de: 'Hintergrundfarbe' },
                  admin: {
                    description: { en: 'Hex color (e.g. #1a2b3c)', de: 'Hex-Farbe (z.B. #1a2b3c)' },
                    condition: (_data, siblingData) => siblingData?.backgroundType === 'color',
                  },
                  validate: (value: string | null | undefined) => {
                    if (!value) return true
                    return /^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})$/.test(value) || 'Invalid hex color'
                  },
                },
                {
                  name: 'backgroundImage',
                  type: 'upload',
                  relationTo: 'media',
                  label: { en: 'Background Image', de: 'Hintergrundbild' },
                  admin: {
                    condition: (_data, siblingData) => siblingData?.backgroundType === 'image',
                  },
                },
                {
                  name: 'ctaButtons',
                  type: 'array',
                  label: { en: 'CTA Buttons', de: 'CTA-Buttons' },
                  maxRows: 3,
                  fields: [
                    {
                      name: 'label',
                      type: 'text',
                      required: true,
                      label: { en: 'Label', de: 'Beschriftung' },
                    },
                    {
                      name: 'url',
                      type: 'text',
                      required: true,
                      label: 'URL',
                    },
                    {
                      name: 'variant',
                      type: 'select',
                      label: { en: 'Variant', de: 'Variante' },
                      defaultValue: 'default',
                      options: [
                        {
                          label: { en: 'Default (filled)', de: 'Standard (gefüllt)' },
                          value: 'default',
                        },
                        { label: { en: 'Outline', de: 'Umriss' }, value: 'outline' },
                      ],
                    },
                    {
                      name: 'icon',
                      type: 'select',
                      label: 'Icon',
                      admin: { isClearable: true },
                      options: startPageIconOptions,
                    },
                  ],
                },
              ],
            },
            // ---- Announcements ----
            {
              name: 'startPageAnnouncements',
              type: 'group',
              label: { en: 'Announcements', de: 'Ankündigungen' },
              access: {
                update: ({ req }) => isCreatorOrAbove(req.user),
              },
              fields: [
                {
                  name: 'enabled',
                  type: 'checkbox',
                  label: { en: 'Enabled', de: 'Aktiviert' },
                  defaultValue: false,
                },
                {
                  name: 'items',
                  type: 'array',
                  label: { en: 'Announcement Items', de: 'Ankündigungen' },
                  fields: [
                    {
                      name: 'title',
                      type: 'text',
                      required: true,
                      label: { en: 'Title', de: 'Titel' },
                    },
                    {
                      name: 'content',
                      type: 'richText',
                      label: { en: 'Content', de: 'Inhalt' },
                    },
                    {
                      name: 'type',
                      type: 'select',
                      label: { en: 'Type', de: 'Typ' },
                      defaultValue: 'info',
                      options: [
                        { label: 'Info', value: 'info' },
                        { label: { en: 'Warning', de: 'Warnung' }, value: 'warning' },
                        { label: { en: 'Success', de: 'Erfolg' }, value: 'success' },
                      ],
                    },
                    {
                      name: 'active',
                      type: 'checkbox',
                      label: { en: 'Active', de: 'Aktiv' },
                      defaultValue: true,
                    },
                  ],
                },
              ],
            },
            // ---- Quick Links ----
            {
              name: 'startPageQuickLinks',
              type: 'group',
              label: { en: 'Quick Links', de: 'Schnellzugriff' },
              access: {
                update: ({ req }) => isCreatorOrAbove(req.user),
              },
              fields: [
                {
                  name: 'enabled',
                  type: 'checkbox',
                  label: { en: 'Enabled', de: 'Aktiviert' },
                  defaultValue: true,
                },
                {
                  name: 'links',
                  type: 'array',
                  label: 'Links',
                  maxRows: 8,
                  fields: [
                    {
                      name: 'title',
                      type: 'text',
                      required: true,
                      label: { en: 'Title', de: 'Titel' },
                    },
                    {
                      name: 'description',
                      type: 'textarea',
                      label: { en: 'Description', de: 'Beschreibung' },
                    },
                    {
                      name: 'url',
                      type: 'text',
                      required: true,
                      label: 'URL',
                    },
                    {
                      name: 'icon',
                      type: 'select',
                      label: 'Icon',
                      admin: { isClearable: true },
                      options: startPageIconOptions,
                    },
                  ],
                },
              ],
            },
            // ---- Recent Activity ----
            {
              name: 'startPageRecentActivity',
              type: 'group',
              label: { en: 'Recent Activity', de: 'Letzte Aktivität' },
              access: {
                update: ({ req }) => isCreatorOrAbove(req.user),
              },
              fields: [
                {
                  name: 'enabled',
                  type: 'checkbox',
                  label: { en: 'Enabled', de: 'Aktiviert' },
                  defaultValue: false,
                },
                {
                  name: 'itemCount',
                  type: 'number',
                  label: { en: 'Number of items', de: 'Anzahl der Einträge' },
                  defaultValue: 6,
                  min: 3,
                  max: 12,
                },
              ],
            },
            // ---- Featured Moodboard ----
            {
              name: 'featuredMoodboard',
              type: 'relationship',
              relationTo: 'moodboards',
              label: { en: 'Featured Moodboard', de: 'Ausgewähltes Moodboard' },
              admin: {
                description: {
                  en: 'Pin a published moodboard to the brand hub page.',
                  de: 'Veröffentlichtes Moodboard auf der Markenhub-Seite hervorheben.',
                },
              },
              filterOptions: ({ id }) => {
                if (!id) return false
                return {
                  and: [{ brand: { equals: id } }, { status: { equals: 'published' } }],
                } as import('payload').Where
              },
            },
            // ---- Brand Hub Hero ----
            {
              name: 'hubHero',
              type: 'group',
              label: { en: 'Brand Hub Hero', de: 'Markenhub-Hero' },
              admin: {
                description: {
                  en: 'Hero of the brand overview page (/brand/[slug]), not the start page at /.',
                  de: 'Hero der Markenübersicht (/brand/[slug]), nicht der Startseite unter /.',
                },
              },
              access: {
                update: ({ req }) => isCreatorOrAbove(req.user),
              },
              fields: [
                {
                  name: 'eyebrow',
                  type: 'text',
                  label: { en: 'Eyebrow', de: 'Dachzeile' },
                  admin: {
                    description: {
                      en: 'Small line above the brand name. Falls back to "Welcome to".',
                      de: 'Kleine Zeile über dem Markennamen. Fällt auf „Willkommen bei" zurück.',
                    },
                  },
                },
                {
                  name: 'accentColor',
                  type: 'text',
                  label: { en: 'Accent Color', de: 'Akzentfarbe' },
                  validate: (value: string | null | undefined) =>
                    !value || /^#[0-9a-fA-F]{6}$/.test(value) || 'Invalid hex color',
                  admin: {
                    description: {
                      en: 'Pick one of the brand colors. Leave empty to choose automatically. Text on it switches between black and white for contrast.',
                      de: 'Eine der Markenfarben wählen. Leer lassen für automatische Auswahl. Text darauf wechselt für den Kontrast zwischen Schwarz und Weiß.',
                    },
                    components: {
                      Field: '/components/admin/HubAccentColorPicker#HubAccentColorPicker',
                    },
                  },
                },
                {
                  name: 'logoSet',
                  type: 'relationship',
                  relationTo: 'logo-sets',
                  label: { en: 'Hub Logo', de: 'Hub-Logo' },
                  admin: {
                    description: {
                      en: 'Logo shown on the hub tile. Leave empty to choose automatically based on the accent color.',
                      de: 'Logo auf der Hub-Kachel. Leer lassen für automatische Auswahl passend zur Akzentfarbe.',
                    },
                  },
                  filterOptions: ({ id }) => {
                    if (!id) return false
                    return { brand: { equals: id } } as import('payload').Where
                  },
                },
                {
                  name: 'intro',
                  type: 'richText',
                  label: { en: 'Intro', de: 'Einleitung' },
                  admin: {
                    description: {
                      en: 'Intro text next to the title. Falls back to description, then mission.',
                      de: 'Einleitungstext neben dem Titel. Fällt auf Beschreibung, dann Mission zurück.',
                    },
                  },
                },
              ],
            },
          ],
        },
      ],
    }, // Quota settings (admin-only)
    {
      name: 'footerSettings',
      type: 'group',
      label: { en: 'Brand Footer Override', de: 'Marken-Footer-Überschreibung' },
      admin: {
        description: {
          en: 'Override platform-level footer content for this brand. Text fields replace the platform value; custom links are appended after platform links.',
          de: 'Plattform-Footer-Inhalte für diese Marke überschreiben. Textfelder ersetzen den Plattformwert; eigene Links werden nach den Plattform-Links angehängt.',
        },
      },
      fields: [
        {
          name: 'copyrightText',
          type: 'text',
          label: { en: 'Copyright Text', de: 'Copyright-Text' },
          admin: {
            description: {
              en: 'Overrides the platform copyright line for this brand.',
              de: 'Überschreibt die Plattform-Urheberrechtszeile für diese Marke.',
            },
          },
        },
        {
          name: 'imprintContent',
          type: 'richText',
          label: { en: 'Imprint / Impressum', de: 'Impressum' },
          admin: {
            description: {
              en: 'Brand-specific imprint shown on /imprint when this brand is active.',
              de: 'Markenspezifisches Impressum, das auf /imprint angezeigt wird, wenn diese Marke aktiv ist.',
            },
          },
        },
        {
          name: 'privacyPolicyUrl',
          type: 'text',
          label: { en: 'Privacy Policy URL', de: 'Datenschutz-URL' },
          admin: {
            description: {
              en: 'Overrides the platform privacy policy URL for this brand.',
              de: 'Überschreibt die Plattform-Datenschutz-URL für diese Marke.',
            },
          },
        },
        {
          name: 'footerLinks',
          type: 'array',
          label: { en: 'Additional Footer Links', de: 'Zusätzliche Footer-Links' },
          admin: {
            description: {
              en: 'Extra links appended after the platform footer links when this brand is active.',
              de: 'Zusätzliche Links, die nach den Plattform-Footer-Links angezeigt werden, wenn diese Marke aktiv ist.',
            },
          },
          fields: [
            {
              name: 'label',
              type: 'text',
              required: true,
              label: { en: 'Label', de: 'Bezeichnung' },
            },
            {
              name: 'url',
              type: 'text',
              required: true,
              label: 'URL',
            },
          ],
        },
      ],
    },
    // Quota settings (admin-only)
    {
      name: 'maxTemplates',
      type: 'number',
      label: { en: 'Max Templates', de: 'Max. Vorlagen' },
      min: 0,
      admin: {
        position: 'sidebar',
        description: '0 or empty = unlimited',
      },
      access: {
        update: ({ req }) => isSuperAdmin(req.user),
      },
    },
    {
      name: 'maxStorageMB',
      type: 'number',
      label: { en: 'Max Storage (MB)', de: 'Max. Speicher (MB)' },
      min: 0,
      admin: {
        position: 'sidebar',
        description: '0 or empty = unlimited',
      },
      access: {
        update: ({ req }) => isSuperAdmin(req.user),
      },
    },
    {
      name: 'brandExport',
      type: 'ui',
      admin: {
        components: {
          Field: '/components/admin/BrandExportButton#BrandExportButton',
        },
      },
    },
    {
      name: 'createdBy',
      type: 'relationship',
      relationTo: 'users',
      label: 'Created By',
      admin: { readOnly: true },
    },
  ],
}
