'use client'

import { useEffect, useRef } from 'react'
import {
  syncAllCachedBrands,
  registerServiceWorker,
  refreshSessionCache,
  getCachedSession,
  clearDataOnUserChange,
} from '@/lib/offline'
import { useOnlineStatus } from './OfflineIndicator'
import { authClient, useSession } from '@/lib/auth-client'

/**
 * PWA Sync Component
 * 
 * This component handles:
 * 1. Service worker registration on mount
 * 2. Automatic brand sync when coming back online
 * 3. Session cache refresh when online
 * 
 * Place this component in the root layout to enable PWA functionality.
 */
export function PWASync() {
  const isOnline = useOnlineStatus()
  const { data: session } = useSession()
  const hasInitialized = useRef(false)
  const wasPreviouslyOffline = useRef(false)

  // Register service worker on mount
  useEffect(() => {
    if (hasInitialized.current) return
    hasInitialized.current = true

    // Register SW
    registerServiceWorker().catch(console.error)

    // Initial sync if online
    if (navigator.onLine) {
      syncAllCachedBrands().catch(console.error)
    }
  }, [])

  // Drop the previous user's cached data when a different account signs in
  const userId = session?.user?.id
  useEffect(() => {
    if (userId) clearDataOnUserChange(userId).catch(console.error)
  }, [userId])

  // Sync when coming back online
  useEffect(() => {
    if (!isOnline) {
      wasPreviouslyOffline.current = true
      return
    }

    if (wasPreviouslyOffline.current) {
      console.log('[PWA] Back online, syncing cached brands...')
      wasPreviouslyOffline.current = false

      // Sync brands
      syncAllCachedBrands().catch(console.error)

      // Refresh session cache if user is logged in
      refreshSessionIfNeeded().catch(console.error)
    }
  }, [isOnline])

  return null // This component doesn't render anything
}

/**
 * Refresh the offline session cache with current session data
 */
async function refreshSessionIfNeeded() {
  try {
    // Check if we have a cached session
    const cachedSession = await getCachedSession()
    if (!cachedSession) return

    // Get current session from auth
    const { data: session } = await authClient.getSession()
    if (!session?.user) return

    // Refresh the cached session
    await refreshSessionCache({
      userId: session.user.id,
      email: session.user.email,
      name: session.user.name || '',
      role: (session.user as { role?: string }).role || 'user',
    })
  } catch (error) {
    console.error('[PWA] Failed to refresh session cache:', error)
  }
}
