import type { GlobalConfig } from 'payload'
import { lexicalEditor } from '@payloadcms/richtext-lexical'
import { revalidateTag } from 'next/cache'
import { isSuperAdmin } from '@/lib/access/roles'

/**
 * PlatformSettings Global
 *
 * Singleton document storing runtime feature flags and whitelabel configuration.
 * Only admins can read or update this global.
 *
 * Features:
 * - wordpressSsoEnabled: WordPress SSO integration
 * - templateBuilderEnabled: Visual template builder + My Creations
 * - yunohostSsoEnabled: OIDC SSO (e.g. Pocket-ID); field name is a legacy identifier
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
    read: ({ req: { user } }) => isSuperAdmin(user),
    update: ({ req: { user } }) => isSuperAdmin(user),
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
      label: 'OIDC SSO',
      defaultValue: false,
      admin: {
        description:
          'Enable single sign-on via an OIDC provider (e.g. Pocket-ID). Requires YUNOHOST_OIDC_* environment variables to be configured.',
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
          'Display name shown in the header next to the logo (e.g. "Grünhof"). Leave empty to show "Brand Platform".',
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
    {
      name: 'footerSettings',
      type: 'group',
      label: 'Footer',
      admin: {
        description:
          'Platform-wide footer content shown on all pages. Brands can override individual fields.',
      },
      fields: [
        {
          name: 'copyrightText',
          type: 'text',
          label: 'Copyright Text',
          admin: {
            description: 'e.g. "© 2025 ACME GmbH". Leave empty to hide the copyright line.',
          },
        },
        {
          name: 'imprintContent',
          type: 'richText',
          // Brand colors need a brand context, which this global doesn't have
          editor: lexicalEditor(),
          label: 'Imprint / Impressum',
          admin: {
            description:
              'Full imprint text shown on the /imprint page. Leave empty to hide the Imprint link.',
          },
        },
        {
          name: 'privacyPolicyUrl',
          type: 'text',
          label: 'Privacy Policy URL',
          admin: {
            description:
              'URL to the privacy policy page (internal or external). Leave empty to hide the link.',
          },
        },
        {
          name: 'footerLinks',
          type: 'array',
          label: 'Custom Footer Links',
          admin: {
            description:
              'Additional links shown in the footer. Brands can append their own links on top of these.',
          },
          fields: [
            {
              name: 'label',
              type: 'text',
              required: true,
              label: 'Label',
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
  ],
  hooks: {
    afterChange: [
      () => {
        revalidateTag('platform-settings', { expire: 0 })
      },
    ],
  },
}
