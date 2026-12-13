# Offline Mode

The Brand Platform supports offline functionality using Serwist (Workbox successor), IndexedDB with LRU eviction, and encrypted session caching.

## Overview

Offline mode provides:
- **Serwist Service Worker**: Declarative caching strategies for different route types
- **IndexedDB Brand Store**: LRU-evicted brand data storage (max 3 brands)
- **Encrypted Session Cache**: AES-GCM encrypted session with 24-hour TTL
- **Sync Manager**: Version-based background sync with media batch downloading
- **Offline UI**: Status indicators, reconnection handling, and offline fallback page

## Architecture

```
┌─────────────────────────────────────────────────────┐
│                   Application                       │
│  React Components + Next.js App Router              │
│  PWASync (root layout) + OfflineIndicator           │
└────────────────┬────────────────────────────────────┘
                 │
                 ▼
┌─────────────────────────────────────────────────────┐
│              Sync Manager                           │
│  - Version-based sync (hash comparison)             │
│  - Batch media downloads (5 concurrent)             │
│  - Service worker message passing                   │
└────────────┬─────────────────────┬──────────────────┘
             │                     │
             ▼                     ▼
┌──────────────────────┐  ┌──────────────────────────┐
│   Service Worker     │  │     IndexedDB            │
│   Serwist (sw.ts)    │  │                          │
│                      │  │   brand-platform-offline: │
│   Cache stores:      │  │   - brands (LRU, max 3)  │
│   - offline-bundles  │  │   - media (blob storage)  │
│   - brand-pages      │  │   - metadata             │
│   - template-pages   │  │                          │
│   - creation-pages   │  │   brand-platform-session: │
│   - media-cache      │  │   - keys (AES-GCM)       │
│   - static-assets    │  │   - sessions (encrypted)  │
└──────────────────────┘  └──────────────────────────┘
```

## Service Worker (Serwist)

### Configuration (`src/app/sw.ts`)

The service worker uses Serwist for declarative caching instead of manual fetch event handlers. It compiles to `public/sw.js` at build time.

### Caching Strategies

| Route | Strategy | Behavior |
|-------|----------|----------|
| `/api/auth/*`, `/admin/*`, `/templates/*/edit` | Network Only | Never cached (real-time required) |
| `/api/offline-bundle` | Network First (10s timeout) | Falls back to cache on timeout |
| `/brand/*`, `/templates`, `/my-creations` | Network First (3s timeout) | Fresh when online; cache is only an offline/slow-network fallback. RSC requests (`RSC: 1` / `?_rsc=`) bypass these caches |
| `/media/*`, `/api/media/*` | Network First (5s timeout) | Access re-checked online; cache serves offline |
| fonts, images, styles | Cache First | Static assets |
| Fallback | `/~offline` | Document requests when offline |

All user caches (`brand-pages`, `template-pages`, `creation-pages`, `media-cache`, `offline-bundles`, `static-assets`), IndexedDB data and the cached session are cleared on sign-out and when a different user signs in (`clearUserData()`; the service worker also handles a `CLEAR_USER_CACHES` message).

### Service Worker Communication

```typescript
// Main thread → Service Worker
navigator.serviceWorker.controller.postMessage({
  type: 'SYNC_BRAND',
  slug: 'my-brand'
})

// Service Worker → Main thread
self.postMessage({
  type: 'BRAND_SYNCED',
  slug: 'my-brand',
  success: true
})
```

## IndexedDB Brand Store

### Configuration

```typescript
// src/lib/offline/brand-store.ts
const DB_NAME = 'brand-platform-offline'
const DB_VERSION = 1
const MAX_CACHED_BRANDS = 3  // Hard limit, LRU eviction
```

### Schema

```typescript
brands: {
  slug (key) → {
    slug: string
    bundle: OfflineBrandBundle     // Full denormalized data
    cachedAt: number
    lastAccessedAt: number         // For LRU tracking
  }
}

media: {
  url (key) → {
    url: string
    blob: Blob
    mimeType: string
    cachedAt: number
  }
}

metadata: {
  key (key) → {
    key: string
    value: unknown
  }
}
```

### Key Functions

| Function | Description |
|----------|-------------|
| `saveBrand(bundle)` | Save brand + auto-trigger LRU eviction |
| `getBrand(slug)` | Retrieve brand, updates `lastAccessedAt` |
| `getAllCachedBrands()` | List cached brands with metadata |
| `getBrandVersion(slug)` | Returns version hash for sync detection |
| `deleteBrand(slug)` | Manual deletion |
| `evictLRUBrands()` | Keep only 3 most recently accessed brands |
| `saveMedia(url, blob, mimeType)` | Cache individual media file |
| `getMedia(url)` | Retrieve cached media blob |
| `getStorageEstimate()` | Storage usage/quota percentages |

### LRU Eviction

When saving a brand, if the count exceeds `MAX_CACHED_BRANDS` (3), the least recently accessed brands are evicted. Uses an IndexedDB index on `lastAccessedAt` for efficient ordering.

## Encrypted Session Cache

### Configuration

```typescript
// src/lib/offline/session-cache.ts
const DB_NAME = 'brand-platform-session'
const DB_VERSION = 1
const SESSION_VALIDITY_MS = 24 * 60 * 60 * 1000  // 24 hours
```

### Encryption

- **Algorithm**: AES-GCM 256-bit
- **IV**: Randomly generated 12-byte `Uint8Array` per encryption
- **Key**: Non-extractable `CryptoKey` stored in IndexedDB (never leaves device)
- **Data**: Session object JSON-stringified before encryption

### Key Functions

| Function | Description |
|----------|-------------|
| `cacheSession(session)` | Encrypt and store user session |
| `getCachedSession()` | Decrypt if valid and not expired |
| `clearCachedSession()` | Delete from DB (logout) |
| `hasCachedSession()` | Boolean check |
| `getSessionTimeRemaining()` | Milliseconds until expiry |
| `refreshSessionCache(session)` | Extend validity on reconnect |

## Sync Manager

### Sync Strategy (`src/lib/offline/sync-manager.ts`)

1. Check online status (`navigator.onLine`)
2. Fetch bundle from `/api/offline-bundle?brand={slug}`
3. Compare `bundle.version` hash with cached version
4. If different: save bundle, cache media in background
5. Media caching: Batch downloads in groups of 5 concurrent requests

### Key Functions

| Function | Description |
|----------|-------------|
| `syncBrandIfStale(slug)` | Fetch bundle, compare hash, save if changed |
| `syncAllCachedBrands()` | Loop all cached brands, return `{ synced, failed, skipped }` |
| `cacheBrandForOffline(slug)` | User-triggered brand caching |
| `registerServiceWorker()` | Register `/sw.js` and set up message listeners |

## Offline Bundle API

**`GET /api/offline-bundle?brand={slug}`**

Returns denormalized bundle of all brand data for offline caching.

```typescript
interface OfflineBrandBundle {
  brand: Brand
  colorPalettes: ColorPalette[]
  typographySpecs: TypographySpec[]
  logoSets: LogoSet[]
  imageryGuidelines: ImageryGuideline[]
  iconographyGuidelines: IconographyGuideline[]
  layoutSystems: LayoutSystem[]
  guidelines: Guideline[]           // Public visibility only
  totalDocs: Record<string, number> // Per-collection totals (collections are not truncated)
  mediaManifest: string[]           // Extracted media URLs
  version: string                   // Content hash
  generatedAt: string               // ISO timestamp
}
```

Cache headers: `private, max-age=3600` with `Vary: Cookie` (response is user-scoped). Rate-limited to 20 requests/min per user (IP when anonymous) and cached server-side for 60 s per user + brand.

## Offline UI Components

### PWASync (`src/components/layout/PWASync.tsx`)

Root layout component that orchestrates all offline setup:
1. Registers service worker on mount (one-time)
2. If online: runs `syncAllCachedBrands()`
3. On reconnect after offline: triggers sync + session refresh
4. Session refresh: calls `/auth/session`, re-encrypts offline session

### OfflineIndicator (`src/components/layout/OfflineIndicator.tsx`)

Visual feedback component:
- **Offline**: Amber badge with wifi-off icon
- **Reconnected**: Green badge (auto-dismisses after 3 seconds)
- Exports `useOnlineStatus()` hook for other components
- Accessible: `role="status"` + `aria-live="polite"`

### Offline Page (`src/app/(frontend)/~offline/page.tsx`)

Service worker fallback for uncached document requests:
- Lists brands available offline from `getAllCachedBrands()`
- Shows cache timestamps
- Links to cached brand pages
- Retry button to check connection

## PWA Manifest

```json
// public/manifest.json
{
  "name": "Brand Platform",
  "short_name": "Brand Platform",
  "start_url": "/",
  "display": "standalone",
  "theme_color": "#0f172a",
  "icons": [
    { "src": "...", "sizes": "192x192", "purpose": "maskable" },
    { "src": "...", "sizes": "512x512", "purpose": "maskable" }
  ],
  "shortcuts": [
    { "name": "Templates", "url": "/templates" },
    { "name": "Brand Portal", "url": "/brand" }
  ]
}
```

## Best Practices

1. **LRU Eviction**: Only 3 brands cached at a time to prevent storage bloat
2. **Version-Based Sync**: Compare content hashes instead of fixed TTL
3. **Encrypted Sessions**: AES-GCM with device-specific non-extractable keys
4. **Batch Media**: Limit concurrent media downloads to 5 to prevent server overload
5. **Graceful Degradation**: Works without service worker support
6. **Silent Failures**: Errors logged but non-blocking (PWASync)
7. **Show Status**: Always indicate offline state and cached data age

## Key Files

| File | Purpose |
|------|---------|
| `src/app/sw.ts` | Serwist service worker configuration |
| `src/lib/offline/brand-store.ts` | IndexedDB brand storage with LRU |
| `src/lib/offline/session-cache.ts` | Encrypted session cache (AES-GCM) |
| `src/lib/offline/sync-manager.ts` | Background sync orchestration |
| `src/components/layout/PWASync.tsx` | Root layout offline setup |
| `src/components/layout/OfflineIndicator.tsx` | Online/offline status UI |
| `src/app/(frontend)/~offline/page.tsx` | Offline fallback page |
| `src/app/api/offline-bundle/route.ts` | Denormalized brand bundle API |
| `public/manifest.json` | PWA manifest |
| `public/sw.js` | Compiled service worker (build output) |

## Related Documentation

- [Architecture](./architecture.md) - System design
- [API Reference](./api-reference.md) - Offline bundle endpoint
- [Collections](./collections.md) - Data structure
