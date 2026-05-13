import type { GlobalConfig } from 'payload'

/**
 * PlatformSettings Global
 *
 * Singleton document storing runtime feature flags for the platform.
 * Only admins can read or update this global.
 *
 * Features:
 * - wordpressSsoEnabled: WordPress SSO integration
 * - templateBuilderEnabled: Visual template builder + My Creations
 * - yunohostSsoEnabled: YunoHost SSO integration (placeholder, not yet implemented)
 */
export const PlatformSettings: GlobalConfig = {
  slug: 'platform-settings',
  admin: {
    group: 'System',
    description: 'Runtime feature toggles for the platform.',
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
  ],
}
