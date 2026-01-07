# Offline Mode

The Brand Platform supports offline functionality, allowing users to work without an internet connection.

## Overview

Offline mode provides:
- **Service Worker**: Caches static assets and API responses
- **IndexedDB Storage**: Stores brand data, templates, and user creations
- **Background Sync**: Queues actions when offline, syncs when online
- **Offline UI**: Special pages and indicators for offline state

## Architecture

```
┌─────────────────────────────────────────────────────┐
│                   Application                       │
│  React Components + Next.js App Router              │
└────────────────┬────────────────────────────────────┘
                 │
                 ▼
┌─────────────────────────────────────────────────────┐
│              Offline Manager                        │
│  - Cache Strategy                                   │
│  - Sync Queue                                       │
│  - Session Cache                                    │
└────────────┬─────────────────────┬──────────────────┘
             │                     │
             ▼                     ▼
┌──────────────────────┐  ┌──────────────────────────┐
│   Service Worker     │  │     IndexedDB            │
│   sw.js              │  │   - brands               │
│                      │  │   - templates            │
│   - Cache First      │  │   - user-creations       │
│   - Network First    │  │   - sync-queue           │
│   - Stale Revalidate │  │   - session-cache        │
└──────────────────────┘  └──────────────────────────┘
```

## Service Worker

### Registration

```typescript
// src/app/(frontend)/layout.tsx
'use client'

import { useEffect } from 'react'

export default function RootLayout({ children }) {
  useEffect(() => {
    if ('serviceWorker' in navigator && process.env.NODE_ENV === 'production') {
      navigator.serviceWorker
        .register('/sw.js')
        .then((registration) => {
          console.log('SW registered:', registration.scope)
        })
        .catch((error) => {
          console.error('SW registration failed:', error)
        })
    }
  }, [])

  return <html>{children}</html>
}
```

### Caching Strategy

```javascript
// public/sw.js
const CACHE_VERSION = 'v1'
const STATIC_CACHE = `static-${CACHE_VERSION}`
const DYNAMIC_CACHE = `dynamic-${CACHE_VERSION}`
const API_CACHE = `api-${CACHE_VERSION}`

// Install event - cache static assets
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE).then((cache) => {
      return cache.addAll([
        '/',
        '/offline',
        '/manifest.json',
        // Add critical static assets
      ])
    })
  )
  self.skipWaiting()
})

// Fetch event - caching strategy
self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)

  // API requests - Network first, fallback to cache
  if (url.pathname.startsWith('/api/')) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const clone = response.clone()
          caches.open(API_CACHE).then((cache) => {
            cache.put(request, clone)
          })
          return response
        })
        .catch(() => {
          return caches.match(request)
        })
    )
    return
  }

  // Static assets - Cache first
  if (request.destination === 'image' || request.destination === 'font') {
    event.respondWith(
      caches.match(request).then((cached) => {
        return cached || fetch(request).then((response) => {
          const clone = response.clone()
          caches.open(DYNAMIC_CACHE).then((cache) => {
            cache.put(request, clone)
          })
          return response
        })
      })
    )
    return
  }

  // HTML pages - Network first, fallback to offline page
  event.respondWith(
    fetch(request)
      .then((response) => {
        const clone = response.clone()
        caches.open(DYNAMIC_CACHE).then((cache) => {
          cache.put(request, clone)
        })
        return response
      })
      .catch(() => {
        return caches.match(request).then((cached) => {
          return cached || caches.match('/offline')
        })
      })
  )
})
```

## IndexedDB Storage

### Brand Store

```typescript
// src/lib/offline/brand-store.ts
import { openDB, type IDBPDatabase } from 'idb'

interface BrandCache {
  slug: string
  name: string
  data: any
  cachedAt: number
  version: string
}

const DB_NAME = 'brand-platform-offline'
const DB_VERSION = 1

async function getDB(): Promise<IDBPDatabase> {
  return openDB(DB_NAME, DB_VERSION, {
    upgrade(db) {
      // Brand store
      if (!db.objectStoreNames.contains('brands')) {
        const brandStore = db.createObjectStore('brands', { keyPath: 'slug' })
        brandStore.createIndex('cachedAt', 'cachedAt')
      }

      // Templates store
      if (!db.objectStoreNames.contains('templates')) {
        const templateStore = db.createObjectStore('templates', { keyPath: 'id' })
        templateStore.createIndex('brandSlug', 'brandSlug')
        templateStore.createIndex('cachedAt', 'cachedAt')
      }

      // User creations store
      if (!db.objectStoreNames.contains('user-creations')) {
        const creationStore = db.createObjectStore('user-creations', { keyPath: 'id' })
        creationStore.createIndex('userId', 'userId')
        creationStore.createIndex('synced', 'synced')
      }

      // Sync queue
      if (!db.objectStoreNames.contains('sync-queue')) {
        const syncStore = db.createObjectStore('sync-queue', { 
          keyPath: 'id',
          autoIncrement: true 
        })
        syncStore.createIndex('createdAt', 'createdAt')
        syncStore.createIndex('type', 'type')
      }
    },
  })
}

/**
 * Cache a brand for offline access
 */
export async function cacheBrand(slug: string, brandData: any): Promise<void> {
  const db = await getDB()
  
  await db.put('brands', {
    slug,
    name: brandData.name,
    data: brandData,
    cachedAt: Date.now(),
    version: '1.0',
  })
}

/**
 * Get cached brand
 */
export async function getCachedBrand(slug: string): Promise<BrandCache | undefined> {
  const db = await getDB()
  return db.get('brands', slug)
}

/**
 * Get all cached brands
 */
export async function getAllCachedBrands(): Promise<BrandCache[]> {
  const db = await getDB()
  return db.getAll('brands')
}

/**
 * Clear expired cache (older than 7 days)
 */
export async function clearExpiredCache(): Promise<void> {
  const db = await getDB()
  const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000
  
  const brands = await db.getAll('brands')
  for (const brand of brands) {
    if (brand.cachedAt < sevenDaysAgo) {
      await db.delete('brands', brand.slug)
    }
  }
}
```

### Sync Manager

```typescript
// src/lib/offline/sync-manager.ts
import { openDB } from 'idb'

interface SyncAction {
  id?: number
  type: 'create' | 'update' | 'delete'
  collection: string
  data: any
  createdAt: number
  retryCount: number
}

/**
 * Queue action for background sync
 */
export async function queueSyncAction(
  type: SyncAction['type'],
  collection: string,
  data: any
): Promise<void> {
  const db = await openDB('brand-platform-offline', 1)
  
  await db.add('sync-queue', {
    type,
    collection,
    data,
    createdAt: Date.now(),
    retryCount: 0,
  })
  
  // Request background sync if available
  if ('serviceWorker' in navigator && 'sync' in self.registration) {
    const registration = await navigator.serviceWorker.ready
    await registration.sync.register('sync-actions')
  } else {
    // Fallback: sync immediately
    await processSyncQueue()
  }
}

/**
 * Process queued sync actions
 */
export async function processSyncQueue(): Promise<void> {
  const db = await openDB('brand-platform-offline', 1)
  const actions = await db.getAll('sync-queue')
  
  for (const action of actions) {
    try {
      await executeSyncAction(action)
      await db.delete('sync-queue', action.id!)
    } catch (error) {
      console.error('Sync failed:', error)
      
      // Increment retry count
      action.retryCount++
      
      if (action.retryCount >= 3) {
        // Max retries reached, remove from queue
        await db.delete('sync-queue', action.id!)
      } else {
        // Update retry count
        await db.put('sync-queue', action)
      }
    }
  }
}

/**
 * Execute a sync action
 */
async function executeSyncAction(action: SyncAction): Promise<void> {
  const { type, collection, data } = action
  
  const endpoint = `/api/${collection}`
  
  let response: Response
  
  switch (type) {
    case 'create':
      response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      })
      break
      
    case 'update':
      response = await fetch(`${endpoint}/${data.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      })
      break
      
    case 'delete':
      response = await fetch(`${endpoint}/${data.id}`, {
        method: 'DELETE',
      })
      break
  }
  
  if (!response.ok) {
    throw new Error(`Sync failed: ${response.statusText}`)
  }
}

/**
 * Get pending sync count
 */
export async function getPendingSyncCount(): Promise<number> {
  const db = await openDB('brand-platform-offline', 1)
  const actions = await db.getAll('sync-queue')
  return actions.length
}
```

## Session Cache

```typescript
// src/lib/offline/session-cache.ts

interface SessionCache {
  key: string
  value: any
  expiresAt: number
}

const CACHE_DURATION = 5 * 60 * 1000 // 5 minutes

/**
 * Session-level caching in memory with IndexedDB fallback
 */
class SessionCacheManager {
  private memoryCache = new Map<string, SessionCache>()
  
  async get(key: string): Promise<any | null> {
    // Check memory cache first
    const cached = this.memoryCache.get(key)
    if (cached && cached.expiresAt > Date.now()) {
      return cached.value
    }
    
    // Fallback to IndexedDB
    const db = await openDB('brand-platform-offline', 1)
    const stored = await db.get('session-cache', key)
    
    if (stored && stored.expiresAt > Date.now()) {
      // Restore to memory
      this.memoryCache.set(key, stored)
      return stored.value
    }
    
    return null
  }
  
  async set(key: string, value: any, duration = CACHE_DURATION): Promise<void> {
    const entry: SessionCache = {
      key,
      value,
      expiresAt: Date.now() + duration,
    }
    
    // Store in memory
    this.memoryCache.set(key, entry)
    
    // Persist to IndexedDB
    const db = await openDB('brand-platform-offline', 1)
    await db.put('session-cache', entry)
  }
  
  async clear(): Promise<void> {
    this.memoryCache.clear()
    const db = await openDB('brand-platform-offline', 1)
    await db.clear('session-cache')
  }
}

export const sessionCache = new SessionCacheManager()
```

## Offline UI

### Offline Indicator

```tsx
// src/components/layout/OfflineIndicator.tsx
'use client'

import { useEffect, useState } from 'react'
import { IconWifiOff, IconWifi } from '@tabler/icons-react'
import { toast } from 'sonner'

export function OfflineIndicator() {
  const [isOnline, setIsOnline] = useState(true)
  
  useEffect(() => {
    setIsOnline(navigator.onLine)
    
    const handleOnline = () => {
      setIsOnline(true)
      toast.success('You are back online')
      
      // Trigger background sync
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.ready.then((registration) => {
          registration.sync.register('sync-actions')
        })
      }
    }
    
    const handleOffline = () => {
      setIsOnline(false)
      toast.warning('You are offline. Some features may be limited.')
    }
    
    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)
    
    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [])
  
  if (isOnline) return null
  
  return (
    <div className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg bg-amber-500 px-4 py-2 text-white shadow-lg">
      <IconWifiOff className="h-5 w-5" />
      <span className="text-sm font-medium">Offline Mode</span>
    </div>
  )
}
```

### Offline Page

```tsx
// src/app/(frontend)/~offline/page.tsx
'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { IconWifiOff, IconRefresh } from '@tabler/icons-react'
import { Button } from '@/components/ui/button'
import { getAllCachedBrands } from '@/lib/offline'

export default function OfflinePage() {
  const [cachedBrands, setCachedBrands] = useState([])
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    getAllCachedBrands()
      .then(setCachedBrands)
      .finally(() => setIsLoading(false))
  }, [])

  return (
    <div className="container mx-auto px-4 py-16">
      <div className="mx-auto max-w-2xl text-center">
        <div className="mb-6 inline-flex h-20 w-20 items-center justify-center rounded-full bg-amber-100">
          <IconWifiOff className="h-10 w-10 text-amber-600" />
        </div>
        
        <h1 className="mb-4 text-3xl font-bold">You're Offline</h1>
        <p className="mb-8 text-gray-600">
          This page isn't available offline. Try one of these options:
        </p>
        
        <div className="mb-8 flex justify-center gap-4">
          <Button onClick={() => window.location.reload()}>
            <IconRefresh className="mr-2 h-4 w-4" />
            Retry
          </Button>
          <Button variant="outline" asChild>
            <Link href="/">Go Home</Link>
          </Button>
        </div>
        
        {cachedBrands.length > 0 && (
          <div>
            <h2 className="mb-4 text-xl font-semibold">Available Offline:</h2>
            <ul className="space-y-2">
              {cachedBrands.map((brand) => (
                <li key={brand.slug}>
                  <Link
                    href={`/brand/${brand.slug}`}
                    className="text-blue-600 hover:underline"
                  >
                    {brand.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  )
}
```

## Usage Patterns

### Cache Brand for Offline Access

```typescript
import { cacheBrand } from '@/lib/offline'

// When user views a brand, cache it
async function viewBrand(slug: string) {
  const brand = await fetch(`/api/brands/${slug}`).then((r) => r.json())
  
  // Cache for offline access
  await cacheBrand(slug, brand)
  
  return brand
}
```

### Create Content Offline

```typescript
import { queueSyncAction } from '@/lib/offline/sync-manager'

async function createUserCreation(data: any) {
  try {
    // Try online first
    const response = await fetch('/api/user-creations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    })
    
    if (response.ok) {
      return await response.json()
    }
  } catch (error) {
    // Queue for background sync
    await queueSyncAction('create', 'user-creations', data)
    
    toast.info('Content saved locally. Will sync when online.')
    
    return { id: `temp-${Date.now()}`, ...data }
  }
}
```

### Check Cache Status

```typescript
import { getCachedBrand } from '@/lib/offline'
import { sessionCache } from '@/lib/offline/session-cache'

async function loadBrand(slug: string) {
  // Check session cache first (fastest)
  const sessionData = await sessionCache.get(`brand:${slug}`)
  if (sessionData) return sessionData
  
  try {
    // Try network
    const response = await fetch(`/api/brands/${slug}`)
    const data = await response.json()
    
    // Cache for offline + session
    await cacheBrand(slug, data)
    await sessionCache.set(`brand:${slug}`, data)
    
    return data
  } catch (error) {
    // Fallback to offline cache
    const cached = await getCachedBrand(slug)
    
    if (cached) {
      toast.info('Loaded from offline cache')
      return cached.data
    }
    
    throw new Error('Brand not available offline')
  }
}
```

## Background Sync

### Service Worker Sync Event

```javascript
// public/sw.js

self.addEventListener('sync', (event) => {
  if (event.tag === 'sync-actions') {
    event.waitUntil(syncPendingActions())
  }
})

async function syncPendingActions() {
  // Import sync manager
  const { processSyncQueue } = await import('/lib/offline/sync-manager.js')
  
  try {
    await processSyncQueue()
    
    // Notify success
    self.registration.showNotification('Sync Complete', {
      body: 'Your changes have been synced',
      icon: '/icons/icon-192.png',
    })
  } catch (error) {
    console.error('Background sync failed:', error)
  }
}
```

## Manifest Configuration

```json
// public/manifest.json
{
  "name": "Brand Platform",
  "short_name": "Brand",
  "description": "Create on-brand marketing materials",
  "start_url": "/",
  "display": "standalone",
  "background_color": "#ffffff",
  "theme_color": "#8b5cf6",
  "icons": [
    {
      "src": "/icons/icon-192.png",
      "sizes": "192x192",
      "type": "image/png"
    },
    {
      "src": "/icons/icon-512.png",
      "sizes": "512x512",
      "type": "image/png"
    }
  ]
}
```

## Best Practices

1. **Cache Strategically**: Don't cache everything - focus on brands user actively views
2. **Expire Old Data**: Clear cache after 7 days to prevent stale data
3. **Show Status**: Always indicate when user is offline or viewing cached data
4. **Graceful Degradation**: Disable features that require network (e.g., real-time collaboration)
5. **Sync Indicators**: Show pending sync count in UI
6. **Error Handling**: Provide clear messages when actions fail offline
7. **Testing**: Test offline mode thoroughly in dev tools

## Related Documentation

- [Architecture](./architecture.md) - System design
- [Template System](./template-system.md) - Template editing
- [Collections](./collections.md) - Data structure
