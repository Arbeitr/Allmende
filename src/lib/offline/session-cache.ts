import { openDB, type DBSchema, type IDBPDatabase } from 'idb'

const DB_NAME = 'brand-platform-session'
const DB_VERSION = 1
const SESSION_VALIDITY_MS = 24 * 60 * 60 * 1000 // 24 hours

interface SessionDB extends DBSchema {
  keys: {
    key: string
    value: {
      id: string
      key: CryptoKey
      createdAt: number
    }
  }
  sessions: {
    key: string
    value: {
      id: string
      encryptedData: ArrayBuffer
      iv: Uint8Array<ArrayBuffer>
      createdAt: number
      expiresAt: number
    }
  }
}

export interface CachedSession {
  userId: string
  email: string
  name: string
  role: string
  expiresAt: number
}

let sessionDbInstance: IDBPDatabase<SessionDB> | null = null

/**
 * Get or create the session database instance
 */
async function getSessionDB(): Promise<IDBPDatabase<SessionDB>> {
  if (sessionDbInstance) return sessionDbInstance

  sessionDbInstance = await openDB<SessionDB>(DB_NAME, DB_VERSION, {
    upgrade(db) {
      if (!db.objectStoreNames.contains('keys')) {
        db.createObjectStore('keys', { keyPath: 'id' })
      }
      if (!db.objectStoreNames.contains('sessions')) {
        db.createObjectStore('sessions', { keyPath: 'id' })
      }
    },
  })

  return sessionDbInstance
}

/**
 * Generate or retrieve the device-unique encryption key
 * Key is stored in IndexedDB and never leaves the device
 */
async function getDeviceKey(): Promise<CryptoKey> {
  const db = await getSessionDB()
  const existingKey = await db.get('keys', 'device-key')

  if (existingKey) {
    return existingKey.key
  }

  // Generate new AES-GCM key
  const key = await crypto.subtle.generateKey(
    {
      name: 'AES-GCM',
      length: 256,
    },
    false, // Not extractable - key stays on device
    ['encrypt', 'decrypt'],
  )

  await db.put('keys', {
    id: 'device-key',
    key,
    createdAt: Date.now(),
  })

  return key
}

/**
 * Encrypt session data using the device key
 */
async function encryptSession(session: CachedSession): Promise<{
  encryptedData: ArrayBuffer
  iv: Uint8Array<ArrayBuffer>
}> {
  const key = await getDeviceKey()
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const encoder = new TextEncoder()
  const data = encoder.encode(JSON.stringify(session))

  const encryptedData = await crypto.subtle.encrypt(
    {
      name: 'AES-GCM',
      iv,
    },
    key,
    data,
  )

  return { encryptedData, iv }
}

/**
 * Decrypt session data using the device key
 */
async function decryptSession(
  encryptedData: ArrayBuffer,
  iv: Uint8Array<ArrayBuffer>,
): Promise<CachedSession | null> {
  try {
    const key = await getDeviceKey()
    const decryptedData = await crypto.subtle.decrypt(
      {
        name: 'AES-GCM',
        iv,
      },
      key,
      encryptedData,
    )

    const decoder = new TextDecoder()
    const json = decoder.decode(decryptedData)
    return JSON.parse(json)
  } catch {
    // Decryption failed - likely corrupted or tampered data
    console.error('[SessionCache] Failed to decrypt session')
    return null
  }
}

/**
 * Save encrypted session to IndexedDB
 * Called after successful login
 */
export async function cacheSession(session: {
  userId: string
  email: string
  name: string
  role: string
}): Promise<void> {
  // Check if Web Crypto is available
  if (!crypto.subtle) {
    console.warn('[SessionCache] Web Crypto not available, skipping session cache')
    return
  }

  const db = await getSessionDB()
  const expiresAt = Date.now() + SESSION_VALIDITY_MS

  const cachedSession: CachedSession = {
    ...session,
    expiresAt,
  }

  const { encryptedData, iv } = await encryptSession(cachedSession)

  await db.put('sessions', {
    id: 'current-session',
    encryptedData,
    iv,
    createdAt: Date.now(),
    expiresAt,
  })

  console.log('[SessionCache] Session cached for offline use (24h validity)')
}

/**
 * Get cached session if valid and not expired
 */
export async function getCachedSession(): Promise<CachedSession | null> {
  // Check if Web Crypto is available
  if (!crypto.subtle) {
    return null
  }

  const db = await getSessionDB()
  const record = await db.get('sessions', 'current-session')

  if (!record) {
    return null
  }

  // Check if session has expired
  if (Date.now() > record.expiresAt) {
    console.log('[SessionCache] Cached session expired, clearing')
    await clearCachedSession()
    return null
  }

  const session = await decryptSession(record.encryptedData, record.iv)

  if (!session) {
    await clearCachedSession()
    return null
  }

  // Double-check expiry from the decrypted data
  if (Date.now() > session.expiresAt) {
    await clearCachedSession()
    return null
  }

  return session
}

/**
 * Clear the cached session (called on logout)
 */
export async function clearCachedSession(): Promise<void> {
  const db = await getSessionDB()
  await db.delete('sessions', 'current-session')
  console.log('[SessionCache] Session cache cleared')
}

/**
 * Check if there's a valid cached session
 */
export async function hasCachedSession(): Promise<boolean> {
  const session = await getCachedSession()
  return session !== null
}

/**
 * Get remaining time until session expiry (in milliseconds)
 */
export async function getSessionTimeRemaining(): Promise<number | null> {
  const session = await getCachedSession()
  if (!session) return null
  return Math.max(0, session.expiresAt - Date.now())
}

/**
 * Refresh the session cache with new data
 * Call this when coming back online to extend validity
 */
export async function refreshSessionCache(session: {
  userId: string
  email: string
  name: string
  role: string
}): Promise<void> {
  await cacheSession(session)
  console.log('[SessionCache] Session cache refreshed')
}
