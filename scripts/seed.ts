import './load-env'
import { randomBytes } from 'node:crypto'
import { getPayload } from 'payload'
import { Pool } from 'pg'
import config from '../src/payload.config'
import { auth } from '../src/lib/auth'
import { assertSeedAllowed } from './seed-guard'

const ADMIN_EMAIL = 'admin@example.com'

/**
 * Create the admin user via better-auth, or reset its password if SEED_ADMIN_PASSWORD is set.
 * Returns the password that was set, or null if an existing admin was left unchanged.
 */
async function createAdminUser(): Promise<string | null> {
  console.log('Checking admin user in better-auth...')

  const pool = new Pool({
    connectionString: process.env.DATABASE_URI,
  })

  try {
    const existingUser = await pool.query('SELECT id FROM "user" WHERE email = $1', [ADMIN_EMAIL])
    const explicitPassword = process.env.SEED_ADMIN_PASSWORD || null

    if (existingUser.rows.length === 0) {
      const password = explicitPassword ?? randomBytes(18).toString('base64url')
      // Use better-auth's API to create the user with proper password hashing
      const result = await auth.api.signUpEmail({
        body: {
          email: ADMIN_EMAIL,
          password,
          name: 'Admin User',
        },
      })

      if (!result.user) {
        console.error('❌ Failed to create admin user')
        return null
      }
      // Update the user's role to admin and verify email (seed users skip email verification)
      await pool.query('UPDATE "user" SET role = $1, "emailVerified" = true WHERE email = $2', [
        'admin',
        ADMIN_EMAIL,
      ])
      console.log(`✅ Admin user created: ${ADMIN_EMAIL}`)
      return password
    }

    if (!explicitPassword) {
      console.log(
        `ℹ️  Admin user exists — password unchanged. Set SEED_ADMIN_PASSWORD to reset it.`,
      )
      return null
    }

    const adminId = existingUser.rows[0].id
    const ctx = await auth.$context
    const hash = await ctx.password.hash(explicitPassword)
    await pool.query('UPDATE account SET password = $1 WHERE "userId" = $2 AND "providerId" = $3', [
      hash,
      adminId,
      'credential',
    ])
    // A reset is meant to restore access, so drop 2FA as well
    await pool.query('DELETE FROM "twoFactor" WHERE "userId" = $1', [adminId])
    await pool.query('UPDATE "user" SET "twoFactorEnabled" = false WHERE id = $1', [adminId])
    console.log(`ℹ️  Admin user exists — password reset from SEED_ADMIN_PASSWORD, 2FA disabled`)
    return explicitPassword
  } finally {
    await pool.end()
  }
}

async function seed() {
  assertSeedAllowed('seed')
  console.log('🌱 Starting seed...')

  const payload = await getPayload({ config: await config })

  const adminPassword = await createAdminUser()

  // Keep the Payload /admin password in sync with the one just set
  if (adminPassword) {
    const { docs: adminDocs } = await payload.find({
      collection: 'users',
      where: { email: { equals: ADMIN_EMAIL } },
      limit: 1,
    })
    if (adminDocs.length > 0) {
      await payload.update({
        collection: 'users',
        id: adminDocs[0].id,
        data: { password: adminPassword },
      })
    }
  }

  const loginHint = adminPassword
    ? `Login with: ${ADMIN_EMAIL} / ${adminPassword}  (shown once — store it now)`
    : `Login with: ${ADMIN_EMAIL} (existing password)`

  // Check if data already exists
  const existingPalettes = await payload.find({ collection: 'color-palettes', limit: 1 })
  if (existingPalettes.docs.length > 0) {
    console.log('⚠️  Seed data already exists. Skipping content creation.')
    console.log('')
    console.log(loginHint)
    process.exit(0)
  }

  // 1. Create Color Palettes
  console.log('Creating color palettes...')

  const primaryPalette = await payload.create({
    collection: 'color-palettes',
    data: {
      name: 'Primary Colors',
      type: 'primary',
      description: 'Main brand colors for primary actions and key brand elements',
      colors: [
        {
          name: 'Brand Blue',
          hex: '#0066CC',
          rgb: 'rgb(0, 102, 204)',
          usage: 'Primary buttons, links, and key brand elements',
          contrastColor: '#FFFFFF',
        },
        {
          name: 'Brand Blue Dark',
          hex: '#004D99',
          rgb: 'rgb(0, 77, 153)',
          usage: 'Hover states and emphasis',
          contrastColor: '#FFFFFF',
        },
        {
          name: 'Brand Blue Light',
          hex: '#3399FF',
          rgb: 'rgb(51, 153, 255)',
          usage: 'Backgrounds and highlights',
          contrastColor: '#000000',
        },
      ],
    },
  })

  const secondaryPalette = await payload.create({
    collection: 'color-palettes',
    data: {
      name: 'Secondary Colors',
      type: 'secondary',
      description: 'Supporting colors for variety and visual interest',
      colors: [
        {
          name: 'Teal',
          hex: '#00A3A3',
          rgb: 'rgb(0, 163, 163)',
          usage: 'Secondary actions and accents',
          contrastColor: '#FFFFFF',
        },
        {
          name: 'Coral',
          hex: '#FF6B6B',
          rgb: 'rgb(255, 107, 107)',
          usage: 'Highlights and call-to-actions',
          contrastColor: '#000000',
        },
        {
          name: 'Purple',
          hex: '#7C3AED',
          rgb: 'rgb(124, 58, 237)',
          usage: 'Creative and premium elements',
          contrastColor: '#FFFFFF',
        },
      ],
    },
  })

  const neutralPalette = await payload.create({
    collection: 'color-palettes',
    data: {
      name: 'Neutral Colors',
      type: 'neutral',
      description: 'Grayscale colors for text, backgrounds, and UI elements',
      colors: [
        { name: 'Black', hex: '#171717', usage: 'Primary text', contrastColor: '#FFFFFF' },
        { name: 'Gray 700', hex: '#404040', usage: 'Secondary text', contrastColor: '#FFFFFF' },
        { name: 'Gray 500', hex: '#737373', usage: 'Muted text', contrastColor: '#FFFFFF' },
        {
          name: 'Gray 200',
          hex: '#E5E5E5',
          usage: 'Borders and dividers',
          contrastColor: '#000000',
        },
        { name: 'Gray 100', hex: '#F5F5F5', usage: 'Subtle backgrounds', contrastColor: '#000000' },
        { name: 'White', hex: '#FFFFFF', usage: 'Primary backgrounds', contrastColor: '#000000' },
      ],
    },
  })

  // 2. Create Typography Specs
  console.log('Creating typography specs...')

  await payload.create({
    collection: 'typography-specs',
    data: {
      name: 'Display',
      category: 'display',
      fontFamily: 'Playfair Display',
      googleFontUrl:
        'https://fonts.googleapis.com/css2?family=Playfair+Display:wght@400;500;600;700&display=swap',
      weights: [{ weight: '700' }, { weight: '600' }],
      styles: {
        fontSize: '3rem',
        lineHeight: '1.1',
        letterSpacing: '-0.02em',
      },
    },
  })

  await payload.create({
    collection: 'typography-specs',
    data: {
      name: 'Heading',
      category: 'heading',
      fontFamily: 'Poppins',
      googleFontUrl:
        'https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700&display=swap',
      weights: [{ weight: '600' }, { weight: '500' }],
      styles: {
        fontSize: '1.5rem',
        lineHeight: '1.3',
        letterSpacing: '-0.01em',
      },
    },
  })

  await payload.create({
    collection: 'typography-specs',
    data: {
      name: 'Body',
      category: 'body',
      fontFamily: 'Inter',
      googleFontUrl:
        'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap',
      weights: [{ weight: '400' }, { weight: '500' }],
      styles: {
        fontSize: '1rem',
        lineHeight: '1.5',
        letterSpacing: '0',
      },
    },
  })

  await payload.create({
    collection: 'typography-specs',
    data: {
      name: 'Caption',
      category: 'caption',
      fontFamily: 'Roboto Mono',
      googleFontUrl:
        'https://fonts.googleapis.com/css2?family=Roboto+Mono:wght@400;500&display=swap',
      weights: [{ weight: '400' }],
      styles: {
        fontSize: '0.875rem',
        lineHeight: '1.4',
        letterSpacing: '0',
      },
    },
  })

  // 3. Create Guidelines
  console.log('Creating guidelines...')

  await payload.create({
    collection: 'guidelines',
    data: {
      title: 'Brand Overview',
      slug: 'overview',
      category: 'overview',
      visibility: 'public',
      order: 1,
      showInNav: true,
      excerpt: 'Introduction to our brand identity and values',
      content: {
        root: {
          type: 'root',
          children: [
            {
              type: 'paragraph',
              version: 1,
              children: [
                {
                  type: 'text',
                  text: 'Welcome to the Brand Platform. This guide will help you understand and apply our brand consistently across all touchpoints.',
                },
              ],
            },
            {
              type: 'heading',
              tag: 'h2',
              version: 1,
              children: [{ type: 'text', text: 'Our Mission' }],
            },
            {
              type: 'paragraph',
              version: 1,
              children: [
                {
                  type: 'text',
                  text: 'We believe in creating exceptional experiences that empower people to achieve more. Our brand reflects this commitment through clarity, consistency, and quality.',
                },
              ],
            },
            {
              type: 'heading',
              tag: 'h2',
              version: 1,
              children: [{ type: 'text', text: 'Brand Values' }],
            },
            {
              type: 'paragraph',
              version: 1,
              children: [
                {
                  type: 'text',
                  text: '• Innovation - We push boundaries and embrace new ideas\n• Trust - We build relationships through transparency\n• Excellence - We strive for the highest quality in everything we do',
                },
              ],
            },
          ],
          direction: 'ltr',
          format: '',
          indent: 0,
          version: 1,
        },
      },
    },
  })

  await payload.create({
    collection: 'guidelines',
    data: {
      title: 'Color Usage',
      slug: 'colors',
      category: 'colors',
      visibility: 'public',
      order: 3,
      showInNav: true,
      excerpt: 'How to use brand colors effectively',
      content: {
        root: {
          type: 'root',
          children: [
            {
              type: 'paragraph',
              version: 1,
              children: [
                {
                  type: 'text',
                  text: 'Our color palette is designed to be distinctive, accessible, and versatile. Use these colors consistently to strengthen brand recognition.',
                },
              ],
            },
          ],
          direction: 'ltr',
          format: '',
          indent: 0,
          version: 1,
        },
      },
      sections: [
        {
          sectionTitle: 'Primary Colors',
          sectionType: 'color-palette',
          colorPaletteRef: [primaryPalette.id],
        },
        {
          sectionTitle: 'Secondary Colors',
          sectionType: 'color-palette',
          colorPaletteRef: [secondaryPalette.id],
        },
        {
          sectionTitle: 'Neutral Colors',
          sectionType: 'color-palette',
          colorPaletteRef: [neutralPalette.id],
        },
        {
          sectionTitle: "Do's and Don'ts",
          sectionType: 'do-dont',
          doDontItems: [
            { type: 'do', description: 'Use primary blue for main call-to-action buttons' },
            {
              type: 'do',
              description: 'Ensure sufficient contrast for accessibility (4.5:1 minimum)',
            },
            { type: 'do', description: 'Use neutrals for body text and backgrounds' },
            { type: 'dont', description: "Don't use colors outside the approved palette" },
            { type: 'dont', description: "Don't place low-contrast text on colored backgrounds" },
            { type: 'dont', description: "Don't modify or alter the brand colors" },
          ],
        },
      ],
    },
  })

  await payload.create({
    collection: 'guidelines',
    data: {
      title: 'Typography',
      slug: 'typography',
      category: 'typography',
      visibility: 'public',
      order: 4,
      showInNav: true,
      excerpt: 'Font families, sizes, and usage guidelines',
      content: {
        root: {
          type: 'root',
          children: [
            {
              type: 'paragraph',
              version: 1,
              children: [
                {
                  type: 'text',
                  text: 'Typography is a key element of our brand identity. We use Inter as our primary typeface for its excellent readability and modern feel.',
                },
              ],
            },
            {
              type: 'heading',
              tag: 'h2',
              version: 1,
              children: [{ type: 'text', text: 'Type Scale' }],
            },
            {
              type: 'paragraph',
              version: 1,
              children: [
                {
                  type: 'text',
                  text: 'Our type scale is designed for clarity and hierarchy. Use display sizes for hero sections, headings for section titles, body for content, and captions for supporting text.',
                },
              ],
            },
          ],
          direction: 'ltr',
          format: '',
          indent: 0,
          version: 1,
        },
      },
    },
  })

  await payload.create({
    collection: 'guidelines',
    data: {
      title: 'Logo Usage',
      slug: 'logos',
      category: 'logo',
      visibility: 'public',
      order: 2,
      showInNav: true,
      excerpt: 'Guidelines for correct logo usage',
      content: {
        root: {
          type: 'root',
          children: [
            {
              type: 'paragraph',
              version: 1,
              children: [
                {
                  type: 'text',
                  text: "Our logo is the most recognizable element of our brand. Follow these guidelines to ensure it's always presented correctly.",
                },
              ],
            },
            {
              type: 'heading',
              tag: 'h2',
              version: 1,
              children: [{ type: 'text', text: 'Clear Space' }],
            },
            {
              type: 'paragraph',
              version: 1,
              children: [
                {
                  type: 'text',
                  text: 'Always maintain minimum clear space around the logo equal to the height of the logomark. This ensures the logo maintains its impact and legibility.',
                },
              ],
            },
            {
              type: 'heading',
              tag: 'h2',
              version: 1,
              children: [{ type: 'text', text: 'Minimum Size' }],
            },
            {
              type: 'paragraph',
              version: 1,
              children: [
                {
                  type: 'text',
                  text: 'The logo should never be displayed smaller than 100px wide for digital or 25mm for print to maintain legibility.',
                },
              ],
            },
          ],
          direction: 'ltr',
          format: '',
          indent: 0,
          version: 1,
        },
      },
      sections: [
        {
          sectionTitle: "Logo Don'ts",
          sectionType: 'do-dont',
          doDontItems: [
            { type: 'do', description: 'Use approved logo files from the asset library' },
            { type: 'do', description: 'Maintain proper clear space around the logo' },
            { type: 'do', description: 'Use the correct color version for each background' },
            { type: 'dont', description: "Don't stretch or distort the logo" },
            { type: 'dont', description: "Don't add effects like shadows or gradients" },
            { type: 'dont', description: "Don't change the logo colors" },
            { type: 'dont', description: "Don't rotate the logo" },
            { type: 'dont', description: "Don't place the logo on busy backgrounds" },
          ],
        },
      ],
    },
  })

  // 4. Create a sample template
  console.log('Creating sample template...')

  await payload.create({
    collection: 'templates',
    data: {
      name: 'Social Media Post - Announcement',
      description: 'Perfect for announcing news, events, or promotions on Instagram and Facebook',
      category: 'social-media',
      subcategory: 'Instagram Post',
      status: 'published',
      format: {
        width: 1080,
        height: 1080,
        preset: 'instagram-post',
        dpi: 72,
      },
      tags: [{ tag: 'instagram' }, { tag: 'social' }, { tag: 'announcement' }, { tag: 'square' }],
      canvasData: {
        version: '6.0.0',
        objects: [
          {
            type: 'rect',
            name: 'background',
            left: 0,
            top: 0,
            width: 1080,
            height: 1080,
            fill: '#0066CC',
            selectable: false,
          },
          {
            type: 'textbox',
            name: 'headline',
            left: 80,
            top: 400,
            width: 920,
            text: 'Your Headline Here',
            fontFamily: 'Inter',
            fontSize: 72,
            fontWeight: 'bold',
            fill: '#FFFFFF',
            textAlign: 'center',
          },
          {
            type: 'textbox',
            name: 'subheadline',
            left: 80,
            top: 520,
            width: 920,
            text: 'Add your supporting message here',
            fontFamily: 'Inter',
            fontSize: 36,
            fill: '#FFFFFF',
            opacity: 0.9,
            textAlign: 'center',
          },
          {
            type: 'textbox',
            name: 'cta',
            left: 80,
            top: 700,
            width: 920,
            text: 'LEARN MORE →',
            fontFamily: 'Inter',
            fontSize: 24,
            fontWeight: '600',
            fill: '#FFFFFF',
            textAlign: 'center',
          },
        ],
        background: '#0066CC',
      },
      editableElements: [
        {
          elementId: 'headline',
          elementType: 'text',
          label: 'Headline',
          permissions: {
            canEditContent: true,
            canMove: false,
            canResize: false,
            canRotate: false,
            canChangeColor: false,
            canChangeFont: false,
          },
          constraints: {
            maxCharacters: 50,
          },
        },
        {
          elementId: 'subheadline',
          elementType: 'text',
          label: 'Subheadline',
          permissions: {
            canEditContent: true,
            canMove: false,
            canResize: false,
            canRotate: false,
            canChangeColor: false,
            canChangeFont: false,
          },
          constraints: {
            maxCharacters: 100,
          },
        },
        {
          elementId: 'cta',
          elementType: 'text',
          label: 'Call to Action',
          permissions: {
            canEditContent: true,
            canMove: false,
            canResize: false,
            canRotate: false,
            canChangeColor: false,
            canChangeFont: false,
          },
          constraints: {
            maxCharacters: 30,
          },
        },
      ],
      lockedElements: [{ elementId: 'background', reason: 'Brand background color' }],
    },
  })

  await payload.create({
    collection: 'templates',
    data: {
      name: 'LinkedIn Banner',
      description: 'Professional banner for LinkedIn company pages and profiles',
      category: 'social-media',
      subcategory: 'LinkedIn Banner',
      status: 'published',
      format: {
        width: 1584,
        height: 396,
        preset: 'linkedin-banner',
        dpi: 72,
      },
      tags: [{ tag: 'linkedin' }, { tag: 'banner' }, { tag: 'professional' }],
      canvasData: {
        version: '6.0.0',
        objects: [
          {
            type: 'rect',
            name: 'background',
            left: 0,
            top: 0,
            width: 1584,
            height: 396,
            fill: '#171717',
          },
          {
            type: 'textbox',
            name: 'company-name',
            left: 80,
            top: 140,
            width: 800,
            text: 'Company Name',
            fontFamily: 'Inter',
            fontSize: 64,
            fontWeight: 'bold',
            fill: '#FFFFFF',
          },
          {
            type: 'textbox',
            name: 'tagline',
            left: 80,
            top: 220,
            width: 800,
            text: 'Your company tagline goes here',
            fontFamily: 'Inter',
            fontSize: 28,
            fill: '#737373',
          },
        ],
        background: '#171717',
      },
      editableElements: [
        {
          elementId: 'company-name',
          elementType: 'text',
          label: 'Company Name',
          permissions: {
            canEditContent: true,
            canMove: false,
            canResize: false,
            canRotate: false,
            canChangeColor: false,
            canChangeFont: false,
          },
          constraints: {
            maxCharacters: 40,
          },
        },
        {
          elementId: 'tagline',
          elementType: 'text',
          label: 'Tagline',
          permissions: {
            canEditContent: true,
            canMove: false,
            canResize: false,
            canRotate: false,
            canChangeColor: false,
            canChangeFont: false,
          },
          constraints: {
            maxCharacters: 60,
          },
        },
      ],
      lockedElements: [{ elementId: 'background', reason: 'Brand background' }],
    },
  })

  console.log('✅ Seed completed successfully!')
  console.log('')
  console.log('Created:')
  console.log('  - 3 Color Palettes')
  console.log('  - 4 Typography Specs')
  console.log('  - 4 Guidelines')
  console.log('  - 2 Templates')
  console.log('')
  console.log(loginHint)
  console.log('You can now browse the platform at http://localhost:3000')

  process.exit(0)
}

seed().catch((error) => {
  console.error('Seed failed:', error)
  process.exit(1)
})
