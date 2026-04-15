import { postgresAdapter } from '@payloadcms/db-postgres'
import { lexicalEditor } from '@payloadcms/richtext-lexical'
import path from 'path'
import { buildConfig } from 'payload'
import { fileURLToPath } from 'url'
import sharp from 'sharp'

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

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

export default buildConfig({
  admin: {
    user: Users.slug,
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
  ],
  editor: lexicalEditor(),
  secret: process.env.PAYLOAD_SECRET || '',
  typescript: {
    outputFile: path.resolve(dirname, 'payload-types.ts'),
  },
  db: postgresAdapter({
    pool: {
      connectionString: process.env.DATABASE_URI || '',
    },
    // Don't drop tables that Payload doesn't manage (e.g., better-auth tables)
    push: false,
  }),
  sharp,
  plugins: [],
})
