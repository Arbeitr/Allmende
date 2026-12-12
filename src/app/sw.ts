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

const USER_CACHE_NAMES = [
  'brand-pages',
  'template-pages',
  'creation-pages',
  'media-cache',
  'offline-bundles',
  'static-assets',
]

function isRscRequest(request: Request, url: URL): boolean {
  return request.headers.get('RSC') === '1' || url.searchParams.has('_rsc')
}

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
    // Brand pages - network first; cache is only an offline fallback (cleared on logout).
    // RSC requests are left to defaultCache so client navigation never gets stale payloads.
    {
      matcher: ({ url, request }) => url.pathname.startsWith('/brand') && !isRscRequest(request, url),
      handler: new NetworkFirst({
        networkTimeoutSeconds: 3,
        cacheName: 'brand-pages',
        plugins: [new CacheableResponsePlugin({ statuses: [200] })],
      }),
    },
    // Templates listing - network first
    {
      matcher: ({ url, request }) =>
        (url.pathname === '/templates' || url.pathname === '/templates/') && !isRscRequest(request, url),
      handler: new NetworkFirst({
        networkTimeoutSeconds: 3,
        cacheName: 'template-pages',
        plugins: [new CacheableResponsePlugin({ statuses: [200] })],
      }),
    },
    // My Creations - network first
    {
      matcher: ({ url, request }) => url.pathname.startsWith('/my-creations') && !isRscRequest(request, url),
      handler: new NetworkFirst({
        networkTimeoutSeconds: 3,
        cacheName: 'creation-pages',
        plugins: [new CacheableResponsePlugin({ statuses: [200] })],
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

  if (event.data && event.data.type === 'CLEAR_USER_CACHES') {
    event.waitUntil(Promise.all(USER_CACHE_NAMES.map((name) => caches.delete(name))))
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
