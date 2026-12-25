import { postgresAdapter } from '@payloadcms/db-postgres'
import { BlocksFeature, lexicalEditor } from '@payloadcms/richtext-lexical'
import { searchPlugin } from '@payloadcms/plugin-search'
import path from 'path'
import { buildConfig } from 'payload'
import type { Where } from 'payload'
import { fileURLToPath } from 'url'
import sharp from 'sharp'
import { env } from './lib/env'

import { Users } from './collections/Users'
import { Media } from './collections/Media'
import { Brands } from './collections/Brands'
import { ColorPalettes } from './collections/ColorPalettes'
import { TypographySpecs } from './collections/TypographySpecs'
import { LogoSets } from './collections/LogoSets'
import { Templates } from './collections/Templates'
import { Guidelines } from './collections/Guidelines'
import { UserCreations } from './collections/UserCreations'
import { IconographyGuidelines } from './collections/IconographyGuidelines'
import { LayoutSystems } from './collections/LayoutSystems'
import { ImageryGuidelines } from './collections/ImageryGuidelines'
import { DownloadableAssets } from './collections/DownloadableAssets'
import { SsoAuditLog } from './collections/SsoAuditLog'
import { ComponentLibraries } from './collections/ComponentLibraries'
import { Invitations } from './collections/Invitations'
import { ActivityLog } from './collections/ActivityLog'
import { Moodboards } from './collections/Moodboards'
import { PlatformSettings } from './globals/PlatformSettings'
import { extractPlainText } from './lib/utils/extract-plain-text'
import { BrandColorBlock } from './lib/lexical/brandColor/block'
import { getAccessibleBrands } from './lib/access/brand-access'
import { isSuperAdmin } from './lib/access/roles'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

export default buildConfig({
  admin: {
    user: Users.slug,
    // No Gravatar: avoids a third-party request (and email hash leak) and keeps img-src strict
    avatar: 'default',
    importMap: {
      baseDir: path.resolve(dirname),
    },
    meta: {
      titleSuffix: '- Brand Platform',
    },
  },
  collections: [
    Users,
    Media,
    Brands,
    ColorPalettes,
    TypographySpecs,
    LogoSets,
    IconographyGuidelines,
    LayoutSystems,
    ImageryGuidelines,
    DownloadableAssets,
    Templates,
    Guidelines,
    UserCreations,
    SsoAuditLog,
    ComponentLibraries,
    Invitations,
    ActivityLog,
    Moodboards,
  ],
  editor: lexicalEditor({
    features: ({ defaultFeatures }) => [
      ...defaultFeatures,
      BlocksFeature({ inlineBlocks: [BrandColorBlock] }),
    ],
  }),
  globals: [PlatformSettings],
  // Unused by the app. Re-enabling also requires restoring the routes under app/(payload)/api.
  graphQL: {
    disable: true,
  },
  secret: env.PAYLOAD_SECRET,
  typescript: {
    outputFile: path.resolve(dirname, 'payload-types.ts'),
  },
  db: postgresAdapter({
    pool: {
      connectionString: env.DATABASE_URI,
    },
    // Don't drop tables that Payload doesn't manage (e.g., better-auth tables)
    push: false,
  }),
  sharp,
  plugins: [
    searchPlugin({
      collections: [
        'color-palettes',
        'templates',
        'logo-sets',
        'typography-specs',
        'guidelines',
        'downloadable-assets',
        'iconography-guidelines',
        'imagery-guidelines',
        'layout-systems',
      ],
      defaultPriorities: {
        'color-palettes': 10,
        templates: 10,
        'logo-sets': 20,
        'typography-specs': 20,
        guidelines: 30,
        'downloadable-assets': 30,
        'iconography-guidelines': 40,
        'imagery-guidelines': 40,
        'layout-systems': 40,
      },
      searchOverrides: {
        access: {
          read: async ({ req }) => {
            if (isSuperAdmin(req.user)) return true
            if (req.user?.role === 'yunohost_setup') return false

            const slugs = (await getAccessibleBrands(req)).map((b) => b.slug).filter(Boolean)
            const conditions: Where[] = []
            if (slugs.length > 0) conditions.push({ brandSlug: { in: slugs } })
            // Unbranded results require authentication
            if (req.user) conditions.push({ brandSlug: { exists: false } })

            if (conditions.length === 0) return false
            return conditions.length === 1 ? conditions[0] : { or: conditions }
          },
        },
        fields: ({ defaultFields }) => [
          ...defaultFields,
          {
            name: 'description',
            type: 'textarea',
            label: 'Search Description',
            admin: { readOnly: true },
          },
          {
            name: 'metadata',
            type: 'json',
            label: 'Display Metadata',
            admin: { readOnly: true },
          },
          {
            name: 'slug',
            type: 'text',
            label: 'Slug',
            index: true,
            admin: { readOnly: true },
          },
          {
            name: 'brandSlug',
            type: 'text',
            label: 'Brand Slug',
            index: true,
            admin: { readOnly: true },
          },
        ],
      },
      beforeSync: async ({ originalDoc, searchDoc, payload }) => {
        const collection = searchDoc.doc.relationTo as string

        // Resolve brand slug — brand can be an object (populated) or a string/number (ID)
        let brandSlug: string | undefined
        const brand = originalDoc?.brand
        if (brand && typeof brand === 'object' && 'slug' in brand) {
          brandSlug = brand.slug as string
        } else if (brand) {
          // Brand is just an ID — look up the slug
          try {
            const brandDoc = await payload.findByID({
              collection: 'brands',
              id: brand as number,
              depth: 0,
            })
            brandSlug = brandDoc?.slug as string | undefined
          } catch {
            // Brand not found — leave brandSlug undefined
          }
        }

        switch (collection) {
          case 'color-palettes': {
            const colors = (originalDoc?.colors || []) as Array<{
              name?: string
              hex?: string
              rgb?: string
              cmyk?: string
              pantone?: string
              shade?: string
              contrastColor?: string
              usage?: string
              colorRatio?: number
            }>
            const colorDescParts = colors.map((c) => {
              const parts = [c.name, c.hex, c.pantone].filter(Boolean)
              return parts.join(' ')
            })
            return {
              ...searchDoc,
              title: originalDoc?.name || searchDoc.title,
              description: [
                originalDoc?.type,
                ...colorDescParts,
                extractPlainText(originalDoc?.colorRatioGuidelines),
              ]
                .filter(Boolean)
                .join(', '),
              metadata: JSON.stringify({
                type: originalDoc?.type,
                colors: colors.map((c) => ({
                  name: c.name,
                  hex: c.hex,
                  rgb: c.rgb,
                  cmyk: c.cmyk,
                  pantone: c.pantone,
                  shade: c.shade,
                  contrastColor: c.contrastColor,
                })),
              }),
              brandSlug,
            }
          }

          case 'templates': {
            const tags = (originalDoc?.tags || []) as Array<{ tag?: string }>
            // Resolve thumbnail URL from upload relation
            let thumbnailUrl: string | undefined
            const thumbnailValue = originalDoc?.thumbnail
            if (thumbnailValue && typeof thumbnailValue === 'object' && 'url' in thumbnailValue) {
              thumbnailUrl = thumbnailValue.url as string
            } else if (thumbnailValue) {
              try {
                const mediaDoc = await payload.findByID({
                  collection: 'media',
                  id: thumbnailValue as number,
                  depth: 0,
                })
                thumbnailUrl = mediaDoc?.url as string | undefined
              } catch {
                // Media not found
              }
            }
            return {
              ...searchDoc,
              title: originalDoc?.name || searchDoc.title,
              description: [
                originalDoc?.description,
                originalDoc?.category,
                originalDoc?.subcategory,
                ...tags.map((t) => t.tag),
              ]
                .filter(Boolean)
                .join(', '),
              metadata: JSON.stringify({
                category: originalDoc?.category,
                subcategory: originalDoc?.subcategory,
                status: originalDoc?.status,
                thumbnailUrl,
              }),
              brandSlug,
            }
          }

          case 'logo-sets': {
            const pngFile = originalDoc?.files?.png
            const svgFile = originalDoc?.files?.svg
            const thumbFileValue = pngFile || svgFile
            let logoThumbUrl: string | undefined
            if (thumbFileValue && typeof thumbFileValue === 'object' && 'url' in thumbFileValue) {
              logoThumbUrl = thumbFileValue.url as string
            } else if (thumbFileValue) {
              try {
                const mediaDoc = await payload.findByID({
                  collection: 'media',
                  id: thumbFileValue as number,
                  depth: 0,
                })
                logoThumbUrl = mediaDoc?.url as string | undefined
              } catch {
                // Media not found
              }
            }
            return {
              ...searchDoc,
              title: originalDoc?.name || searchDoc.title,
              description: [originalDoc?.variant, originalDoc?.format].filter(Boolean).join(', '),
              metadata: JSON.stringify({
                variant: originalDoc?.variant,
                format: originalDoc?.format,
                thumbnailUrl: logoThumbUrl,
              }),
              brandSlug,
            }
          }

          case 'typography-specs': {
            const weights = (originalDoc?.weights || []) as Array<{ weight?: string }>
            return {
              ...searchDoc,
              title: originalDoc?.name || searchDoc.title,
              description: [
                originalDoc?.fontFamily,
                originalDoc?.category,
                ...weights.map((w) => w.weight),
              ]
                .filter(Boolean)
                .join(', '),
              metadata: JSON.stringify({
                fontFamily: originalDoc?.fontFamily,
                category: originalDoc?.category,
                weights: weights.map((w) => w.weight).filter(Boolean),
                googleFontUrl: originalDoc?.googleFontUrl,
              }),
              brandSlug,
            }
          }

          case 'guidelines': {
            return {
              ...searchDoc,
              title: originalDoc?.title || searchDoc.title,
              description: [originalDoc?.category, originalDoc?.slug].filter(Boolean).join(', '),
              slug: originalDoc?.slug,
              metadata: JSON.stringify({
                slug: originalDoc?.slug,
                category: originalDoc?.category,
                visibility: originalDoc?.visibility,
              }),
              brandSlug,
            }
          }

          case 'downloadable-assets': {
            const previewImg = originalDoc?.previewImage
            let previewUrl: string | undefined
            if (previewImg && typeof previewImg === 'object' && 'url' in previewImg) {
              previewUrl = previewImg.url as string
            } else if (previewImg) {
              try {
                const mediaDoc = await payload.findByID({
                  collection: 'media',
                  id: previewImg as number,
                  depth: 0,
                })
                previewUrl = mediaDoc?.url as string | undefined
              } catch {
                // Media not found
              }
            }
            return {
              ...searchDoc,
              title: originalDoc?.name || searchDoc.title,
              description: [originalDoc?.type, extractPlainText(originalDoc?.description)]
                .filter(Boolean)
                .join(', '),
              metadata: JSON.stringify({
                type: originalDoc?.type,
                previewUrl,
              }),
              brandSlug,
            }
          }

          case 'iconography-guidelines': {
            return {
              ...searchDoc,
              title: originalDoc?.name || searchDoc.title,
              description: [originalDoc?.style, extractPlainText(originalDoc?.description)]
                .filter(Boolean)
                .join(', '),
              metadata: JSON.stringify({
                style: originalDoc?.style,
              }),
              brandSlug,
            }
          }

          case 'imagery-guidelines': {
            return {
              ...searchDoc,
              title: originalDoc?.name || searchDoc.title,
              description: extractPlainText(originalDoc?.overview) || '',
              metadata: JSON.stringify({}),
              brandSlug,
            }
          }

          case 'layout-systems': {
            return {
              ...searchDoc,
              title: originalDoc?.name || searchDoc.title,
              description: extractPlainText(originalDoc?.description) || '',
              metadata: JSON.stringify({}),
              brandSlug,
            }
          }

          default:
            return {
              ...searchDoc,
              brandSlug,
            }
        }
      },
    }),
  ],
})
