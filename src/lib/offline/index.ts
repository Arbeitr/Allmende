/**
 * Offline functionality exports
 * 
 * This module provides offline-first capabilities for the Brand Platform PWA:
 * - Brand content caching with LRU eviction (max 3 brands)
 * - Encrypted session storage with 24-hour validity
 * - Automatic sync on app open when online
 */

// Brand storage
export {
  saveBrand,
  getBrand,
  getAllCachedBrands,
  getBrandVersion,
  deleteBrand,
  checkBrandNeedsSync,
  saveMedia,
  getMedia,
  clearAllOfflineData,
  getStorageEstimate,
} from './brand-store'

// Session cache
export {
  cacheSession,
  getCachedSession,
  clearCachedSession,
  hasCachedSession,
  getSessionTimeRemaining,
  refreshSessionCache,
  type CachedSession,
} from './session-cache'

// Cleanup on logout / user change
export { clearUserData, clearDataOnUserChange } from './clear-user-data'

// Sync manager
export {
  syncBrandIfStale,
  syncAllCachedBrands,
  cacheBrandForOffline,
  registerServiceWorker,
  requestNotificationPermission,
} from './sync-manager'
