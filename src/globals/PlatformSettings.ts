import type { GlobalConfig } from 'payload'
import { revalidateTag } from 'next/cache'

/**
 * PlatformSettings Global
 *
 * Singleton document storing runtime feature flags and whitelabel configuration.
 * Only admins can read or update this global.
 *
 * Features:
 * - wordpressSsoEnabled: WordPress SSO integration
 * - templateBuilderEnabled: Visual template builder + My Creations
 * - yunohostSsoEnabled: YunoHost SSO integration (placeholder, not yet implemented)
 * - featuredBrand: Brand whose start page replaces the generic fallback homepage
 * - platformName: Display name shown in the header (replaces "Brand Platform")
 * - platformLogo: Logo shown in the header (replaces the default icon)
 */
export const PlatformSettings: GlobalConfig = {
  slug: 'platform-settings',
  admin: {
    group: 'System',
    description: 'Runtime feature toggles and whitelabel configuration for the platform.',
  },
  access: {
    read: ({ req: { user } }) => user?.role === 'admin',
    update: ({ req: { user } }) => user?.role === 'admin',
  },
  fields: [
    {
      name: 'wordpressSsoEnabled',
      type: 'checkbox',
      label: 'WordPress SSO',
      defaultValue: true,
      admin: {
        description:
          'Enable the WordPress SSO integration. When disabled, all SSO API endpoints return 403 and the WordPress SSO dashboard card is hidden.',
      },
    },
    {
      name: 'templateBuilderEnabled',
      type: 'checkbox',
      label: 'Template Builder',
      defaultValue: true,
      admin: {
        description:
          'Enable the visual Template Builder and My Creations pages. When disabled, those routes redirect to the home page.',
      },
    },
    {
      name: 'yunohostSsoEnabled',
      type: 'checkbox',
      label: 'YunoHost SSO',
      defaultValue: false,
      admin: {
        description:
          'Enable the YunoHost SSO integration via Pocket-ID (OIDC). Requires YUNOHOST_OIDC_* environment variables to be configured.',
      },
    },
    {
      name: 'featuredBrand',
      type: 'relationship',
      relationTo: 'brands',
      hasMany: false,
      admin: {
        description:
          "When set, this brand's configured start page replaces the generic fallback homepage for users without a brand selected.",
      },
    },
    {
      name: 'platformName',
      type: 'text',
      label: 'Platform Name',
      admin: {
        description:
          'Display name shown in the header next to the logo (e.g. "QuPiLs"). Leave empty to show "Brand Platform".',
      },
    },
    {
      name: 'platformLogo',
      type: 'upload',
      relationTo: 'media',
      label: 'Platform Logo',
      admin: {
        description:
          'Logo displayed in the header. Leave empty to show the default icon. Recommended: SVG or PNG with transparent background, min 48×48px.',
      },
    },
  ],
  hooks: {
    afterChange: [
      () => {
        revalidateTag('platform-settings')
      },
    ],
  },
}
