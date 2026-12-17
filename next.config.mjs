import { withPayload } from '@payloadcms/next/withPayload'
import createNextIntlPlugin from 'next-intl/plugin'
import withSerwistInit from '@serwist/next'
import { IMAGE_WIDTHS } from './src/lib/image-widths.mjs'

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts')

const withSerwist = withSerwistInit({
  swSrc: 'src/app/sw.ts',
  swDest: 'public/sw.js',
  disable: process.env.NODE_ENV === 'development',
})

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  // Load these from node_modules instead of bundling them. jsdom (via isomorphic-dompurify) ships a
  // worker-thread script that calls process.exit(0) after 5 s when bundled into the main server,
  // which silently killed the production app.
  serverExternalPackages: ['isomorphic-dompurify', 'jsdom', 'pino', 'prom-client'],
  // ESLint and TypeScript checks are run in CI, not during Docker build.
  // The build machine has limited RAM; skipping these saves ~400s and prevents OOM.
  eslint: { ignoreDuringBuilds: true },
  typescript: { ignoreBuildErrors: true },
  // Custom loader disables /_next/image: its internal fetch has no cookies, so private-brand media 403'd.
  images: {
    loader: 'custom',
    loaderFile: './src/lib/image-loader.ts',
    deviceSizes: IMAGE_WIDTHS.filter((w) => w >= 640),
    imageSizes: IMAGE_WIDTHS.filter((w) => w < 640),
  },
  // Limit worker threads to 1 to prevent OOM on low-memory build servers
  experimental: {
    cpus: 1,
    // Trades a little build time for a lower peak heap (4 GB build servers)
    webpackMemoryOptimizations: true,
    // Payload Admin uses Server Actions for form submissions; raise the limit to
    // accommodate large media uploads (images, PDFs, ZIPs).
    serverActions: {
      bodySizeLimit: '50mb',
    },
  },
  webpack: (webpackConfig) => {
    webpackConfig.resolve.extensionAlias = {
      '.cjs': ['.cts', '.cjs'],
      '.js': ['.ts', '.tsx', '.js', '.jsx'],
      '.mjs': ['.mts', '.mjs'],
    }

    return webpackConfig
  },
}

// Chain order: withSerwist (outermost) → withPayload → withNextIntl
export default withSerwist(
  withPayload(withNextIntl(nextConfig), { devBundleServerPackages: false }),
)
