'use client'

import { useState, useEffect, useSyncExternalStore } from 'react'
import { IconWifiOff, IconWifi } from '@tabler/icons-react'
import { cn } from '@/lib/utils'

function subscribeOnlineStatus(onChange: () => void) {
  window.addEventListener('online', onChange)
  window.addEventListener('offline', onChange)
  return () => {
    window.removeEventListener('online', onChange)
    window.removeEventListener('offline', onChange)
  }
}

/**
 * Hook to track online/offline status
 */
export function useOnlineStatus() {
  return useSyncExternalStore(
    subscribeOnlineStatus,
    () => navigator.onLine,
    () => true,
  )
}

interface OfflineIndicatorProps {
  className?: string
  showOnlineStatus?: boolean
}

/**
 * Visual indicator for offline status
 * Shows a badge in the header when the app is offline
 */
export function OfflineIndicator({ className, showOnlineStatus = false }: OfflineIndicatorProps) {
  const isOnline = useOnlineStatus()
  const [wasOffline, setWasOffline] = useState(false)
  if (!isOnline && !wasOffline) setWasOffline(true)
  const showReconnected = isOnline && wasOffline

  // Show "reconnected" message briefly
  useEffect(() => {
    if (!showReconnected) return
    const timer = setTimeout(() => setWasOffline(false), 3000)
    return () => clearTimeout(timer)
  }, [showReconnected])

  // Don't show anything if online (unless showOnlineStatus is true or just reconnected)
  if (isOnline && !showReconnected && !showOnlineStatus) {
    return null
  }

  return (
    <div
      className={cn(
        'flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium transition-all duration-300',
        isOnline
          ? showReconnected
            ? 'bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-300'
            : 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300'
          : 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200',
        className
      )}
      role="status"
      aria-live="polite"
    >
      {isOnline ? (
        <>
          <IconWifi className="h-3.5 w-3.5" />
          <span>{showReconnected ? 'Reconnected' : 'Online'}</span>
        </>
      ) : (
        <>
          <IconWifiOff className="h-3.5 w-3.5" />
          <span>Offline</span>
        </>
      )}
    </div>
  )
}

/**
 * Offline banner that appears at the top of the page
 * Use this for more prominent offline indication
 */
export function OfflineBanner() {
  const isOnline = useOnlineStatus()

  if (isOnline) return null

  return (
    <div
      className="flex items-center justify-center gap-2 bg-amber-500 px-4 py-2 text-sm font-medium text-white"
      role="alert"
    >
      <IconWifiOff className="h-4 w-4" />
      <span>You&apos;re offline. Some features may be limited.</span>
    </div>
  )
}
