# Testing

Related: `api-routes.instructions.md`, `collections.instructions.md`

## Test Structure

```
tests/
├── int/                    # Integration tests (Vitest)
│   └── api.int.spec.ts
└── e2e/                    # End-to-end tests (Playwright)
    └── frontend.e2e.spec.ts
```

## Commands

```bash
pnpm test:int     # Run integration tests (Vitest)
pnpm test:e2e     # Run E2E tests (Playwright, requires running server)
pnpm test         # Run both
pnpm lint         # ESLint
tsc --noEmit      # Type-check without building
pnpm devsafe      # Clean .next cache and start dev server
pnpm seed         # Populate database with sample data
pnpm seed:gruenhof # Add the fictional demo brand "Grünhof"
pnpm gc:thumbnails # Garbage collect orphaned thumbnail media
```

## Integration Tests (Vitest)

### Configuration

```typescript
// vitest.config.mts
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tsconfigPaths from 'vite-tsconfig-paths'

export default defineConfig({
  plugins: [tsconfigPaths(), react()],
  test: {
    environment: 'jsdom',
    setupFiles: ['./vitest.setup.ts'],
    include: ['tests/int/**/*.int.spec.ts'],
  },
})
```

```typescript
// vitest.setup.ts
import 'dotenv/config'  // Loads .env or test.env
```

### Test Pattern

Integration tests use a real Payload instance:

```typescript
// tests/int/api.int.spec.ts
import { getPayload, Payload } from 'payload'
import config from '@/payload.config'
import { describe, it, beforeAll, expect } from 'vitest'

let payload: Payload

describe('API', () => {
  beforeAll(async () => {
    const payloadConfig = await config
    payload = await getPayload({ config: payloadConfig })
  })

  it('fetches users', async () => {
    const users = await payload.find({
      collection: 'users',
    })
    expect(users).toBeDefined()
    expect(users.docs).toBeInstanceOf(Array)
  })
})
```

### Testing Collections

```typescript
describe('Templates', () => {
  let payload: Payload

  beforeAll(async () => {
    const payloadConfig = await config
    payload = await getPayload({ config: payloadConfig })
  })

  it('creates a template', async () => {
    const template = await payload.create({
      collection: 'templates',
      data: {
        name: 'Test Template',
        category: 'social-media',
        format: { width: 1080, height: 1080 },
        canvasData: { objects: [] },
        status: 'draft',
      },
    })

    expect(template.id).toBeDefined()
    expect(template.name).toBe('Test Template')
  })

  it('enforces access control', async () => {
    // Local API bypasses access by default
    // To test access control, use overrideAccess: false
    const templates = await payload.find({
      collection: 'templates',
      overrideAccess: false,
      user: null,  // Anonymous user
    })

    // Should only return published templates
    templates.docs.forEach((doc) => {
      expect(doc.status).toBe('published')
    })
  })

  it('filters by category', async () => {
    const templates = await payload.find({
      collection: 'templates',
      where: {
        category: { equals: 'social-media' },
      },
    })

    templates.docs.forEach((doc) => {
      expect(doc.category).toBe('social-media')
    })
  })
})
```

### Testing Hooks

```typescript
describe('UserCreations hooks', () => {
  it('auto-assigns createdBy on create', async () => {
    // Create a test user
    const user = await payload.create({
      collection: 'users',
      data: {
        email: 'test@example.com',
        password: 'password123',
        role: 'viewer',
      },
    })

    // Create with user context
    const creation = await payload.create({
      collection: 'user-creations',
      data: {
        name: 'My Creation',
        template: templateId,
        canvasData: {},
      },
      user,
      overrideAccess: false,
    })

    expect(creation.createdBy).toBe(user.id)
  })
})
```

## E2E Tests (Playwright)

### Configuration

```typescript
// playwright.config.ts
import { defineConfig, devices } from '@playwright/test'
import 'dotenv/config'

export default defineConfig({
  testDir: './tests/e2e',
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: 'html',
  use: {
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], channel: 'chromium' },
    },
  ],
  webServer: {
    command: 'pnpm dev',
    reuseExistingServer: true,
    url: 'http://localhost:3000',
  },
})
```

### Test Pattern

```typescript
// tests/e2e/frontend.e2e.spec.ts
import { test, expect, Page } from '@playwright/test'

test.describe('Frontend', () => {
  test('can go on homepage', async ({ page }) => {
    await page.goto('http://localhost:3000')
    await expect(page).toHaveTitle(/Brand Platform/)
  })

  test('can navigate to templates', async ({ page }) => {
    await page.goto('http://localhost:3000')
    await page.click('text=Templates')
    await expect(page).toHaveURL(/\/templates/)
  })
})
```

### Testing Template Editor

```typescript
test.describe('Template Editor', () => {
  test('loads template canvas', async ({ page }) => {
    await page.goto('http://localhost:3000/templates/123/edit')
    
    // Wait for Fabric.js canvas to initialize
    await page.waitForSelector('canvas')
    
    // Check canvas dimensions
    const canvas = page.locator('canvas')
    await expect(canvas).toBeVisible()
  })

  test('can edit text element', async ({ page }) => {
    await page.goto('http://localhost:3000/templates/123/edit')
    await page.waitForSelector('canvas')
    
    // Click on text element (assuming known position)
    await page.click('canvas', { position: { x: 100, y: 50 } })
    
    // Check that text input appears
    const input = page.locator('input[name="text-content"]')
    await expect(input).toBeVisible()
  })
})
```

### Authentication in E2E

```typescript
test.describe('Authenticated flows', () => {
  test.beforeEach(async ({ page }) => {
    // Login before each test
    await page.goto('http://localhost:3000/login')
    await page.fill('input[name="email"]', 'test@example.com')
    await page.fill('input[name="password"]', 'password123')
    await page.click('button[type="submit"]')
    await page.waitForURL('http://localhost:3000')
  })

  test('can access user creations', async ({ page }) => {
    await page.goto('http://localhost:3000/my-creations')
    await expect(page.locator('h1')).toContainText('My Creations')
  })

  test('can save template creation', async ({ page }) => {
    await page.goto('http://localhost:3000/templates/123/edit')
    
    // Make changes...
    
    // Save
    await page.click('button:has-text("Save")')
    
    // Verify save success
    await expect(page.locator('.toast')).toContainText('Saved')
  })
})
```

## Environment Variables

```bash
# test.env
DATABASE_URI=postgresql://user:pass@localhost:5432/brand_platform_test
PAYLOAD_SECRET=test-secret-min-32-characters-long
BETTER_AUTH_SECRET=test-better-auth-secret
BETTER_AUTH_URL=http://localhost:3000
```

## Test Utilities

### Creating Test Data

```typescript
// tests/helpers/fixtures.ts
import { Payload } from 'payload'

export async function createTestUser(payload: Payload, role: string = 'viewer') {
  return payload.create({
    collection: 'users',
    data: {
      email: `test-${Date.now()}@example.com`,
      password: 'password123',
      role,
    },
  })
}

export async function createTestTemplate(payload: Payload) {
  return payload.create({
    collection: 'templates',
    data: {
      name: `Test Template ${Date.now()}`,
      category: 'social-media',
      format: { width: 1080, height: 1080, dpi: 72 },
      canvasData: {
        version: '6.0.0',
        objects: [
          {
            type: 'Textbox',
            name: 'headline',
            text: 'Test Headline',
            left: 100,
            top: 50,
          },
        ],
      },
      status: 'published',
    },
  })
}
```

### Cleanup

```typescript
afterAll(async () => {
  // Clean up test data
  await payload.delete({
    collection: 'templates',
    where: { name: { contains: 'Test Template' } },
  })
})
```

## Key Files

- `vitest.config.mts` - Vitest configuration
- `vitest.setup.ts` - Test setup (env loading)
- `playwright.config.ts` - Playwright configuration
- `test.env` - Test environment variables
- `tests/int/api.int.spec.ts` - Integration test example
- `tests/e2e/frontend.e2e.spec.ts` - E2E test example
- `scripts/gc-thumbnails.ts` - Orphaned thumbnail garbage collector
- `scripts/seed.ts` - Database seeder
- `scripts/seed-gruenhof.ts` - Demo brand "Grünhof" seeder (content in `scripts/gruenhof/`)
