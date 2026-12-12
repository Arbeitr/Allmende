/// <reference lib="webworker" />
import { defaultCache } from '@serwist/next/worker'
import type { PrecacheEntry, SerwistGlobalConfig } from 'serwist'
import { Serwist, NetworkFirst, CacheFirst, NetworkOnly, CacheableResponsePlugin } from 'serwist'

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined
  }
}

declare const self: ServiceWorkerGlobalScope & typeof globalThis

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  skipWaiting: true,
  clientsClaim: true,
  navigationPreload: true,
  runtimeCaching: [
    // Auth routes - always network only (no caching)
    {
      matcher: ({ url }) => url.pathname.startsWith('/api/auth'),
      handler: new NetworkOnly(),
    },
    // Admin panel - network only
    {
      matcher: ({ url }) => url.pathname.startsWith('/admin'),
      handler: new NetworkOnly(),
    },
    // Template editor - network only (Fabric.js requires online)
    {
      matcher: ({ url }) => url.pathname.match(/\/templates\/[^/]+\/edit/),
      handler: new NetworkOnly(),
    },
    // Offline bundle API - network first with long cache
    {
      matcher: ({ url }) => url.pathname.startsWith('/api/offline-bundle'),
      handler: new NetworkFirst({
        cacheName: 'offline-bundles',
        networkTimeoutSeconds: 10,
        plugins: [
          {
            cacheKeyWillBeUsed: async ({ request }) => {
              // Use the full URL including query params as cache key
              return request.url
            },
          },
        ],
      }),
    },
    // Brand pages - network first; cache is only an offline fallback (cleared on logout)
    {
      matcher: ({ url }) => url.pathname.startsWith('/brand'),
      handler: new NetworkFirst({
        networkTimeoutSeconds: 5,
        cacheName: 'brand-pages',
        plugins: [
          {
            cacheWillUpdate: async ({ response }) => {
              // Only cache successful responses
              return response.status === 200 ? response : null
            },
          },
        ],
      }),
    },
    // Templates listing - network first
    {
      matcher: ({ url }) => url.pathname === '/templates' || url.pathname === '/templates/',
      handler: new NetworkFirst({
        networkTimeoutSeconds: 5,
        cacheName: 'template-pages',
      }),
    },
    // My Creations - network first
    {
      matcher: ({ url }) => url.pathname.startsWith('/my-creations'),
      handler: new NetworkFirst({
        networkTimeoutSeconds: 5,
        cacheName: 'creation-pages',
      }),
    },
    // Media files - network first so revoked access is re-checked; cache only serves offline
    {
      matcher: ({ url }) => url.pathname.startsWith('/media') || url.pathname.startsWith('/api/media'),
      handler: new NetworkFirst({
        cacheName: 'media-cache',
        networkTimeoutSeconds: 5,
        plugins: [
          new CacheableResponsePlugin({ statuses: [200] }),
        ],
      }),
    },
    // Static assets (fonts, images) - cache first
    {
      matcher: ({ request }) =>
        request.destination === 'font' ||
        request.destination === 'image' ||
        request.destination === 'style',
      handler: new CacheFirst({
        cacheName: 'static-assets',
        plugins: [
          new CacheableResponsePlugin({ statuses: [0, 200] }),
        ],
      }),
    },
    // Default: use built-in Next.js caching strategy
    ...defaultCache,
  ],
  fallbacks: {
    entries: [
      {
        url: '/~offline',
        matcher: ({ request }) => request.destination === 'document',
      },
    ],
  },
})

// Listen for messages from the main thread
self.addEventListener('message', (event: ExtendableMessageEvent) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting()
  }

  // Handle brand sync requests
  if (event.data && event.data.type === 'SYNC_BRAND') {
    const { slug } = event.data
    // Trigger background sync for specific brand
    event.waitUntil(
      fetch(`/api/offline-bundle?brand=${slug}`)
        .then((response) => response.json())
        .then(() => {
          // Post message back with sync result
          self.clients.matchAll().then((clients: readonly Client[]) => {
            clients.forEach((client: Client) => {
              client.postMessage({
                type: 'BRAND_SYNCED',
                slug,
                success: true,
              })
            })
          })
        })
        .catch((error: Error) => {
          self.clients.matchAll().then((clients: readonly Client[]) => {
            clients.forEach((client: Client) => {
              client.postMessage({
                type: 'BRAND_SYNCED',
                slug,
                success: false,
                error: error.message,
              })
            })
          })
        })
    )
  }
})

serwist.addEventListeners()
