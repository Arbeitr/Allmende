export type IdMap = Map<string, string>

/** All entity ID maps used during import */
export interface AllIdMaps {
  media: IdMap
  brands: IdMap
  'color-palettes': IdMap
  'typography-specs': IdMap
  'logo-sets': IdMap
  'iconography-guidelines': IdMap
  'imagery-guidelines': IdMap
  'layout-systems': IdMap
  guidelines: IdMap
  moodboards: IdMap
  'downloadable-assets': IdMap
}

/** Keys that should never be included when creating a new document */
const STRIP_KEYS = new Set(['id', 'createdAt', 'updatedAt', '_status', 'globalType'])

/**
 * Determines if an object is a populated Payload media document
 * (has id + filename + mimeType).
 */
function isMediaObject(obj: Record<string, unknown>): boolean {
  return (
    typeof obj.id === 'string' &&
    typeof obj.filename === 'string' &&
    typeof obj.mimeType === 'string'
  )
}

/**
 * Determines if an object is any populated Payload relationship document
 * (has an id field — could be a media object or any other collection doc).
 */
function isRelationshipObject(obj: Record<string, unknown>): boolean {
  return typeof obj.id === 'string'
}

/**
 * Recursively remaps a value from an exported brand document so it is safe
 * to use in a `payload.create()` call on the target instance:
 *
 * - Strips `id`, `createdAt`, `updatedAt` from objects
 * - Replaces populated media objects with just the new media ID string
 * - Replaces other populated relationship objects with the new ID string
 *   (looked up from allMaps; falls back to old ID if not found)
 * - Recurses into arrays and nested objects
 */
export function remapValue(value: unknown, allMaps: AllIdMaps): unknown {
  if (value === null || value === undefined) return value
  if (typeof value !== 'object') return value

  if (Array.isArray(value)) {
    return value.map((item) => remapValue(item, allMaps))
  }

  const obj = value as Record<string, unknown>

  // Handle populated media objects — return just the new ID
  if (isMediaObject(obj)) {
    const oldId = obj.id as string
    return allMaps.media.get(oldId) ?? oldId
  }

  // Handle other populated relationship objects — look up in all entity maps
  if (isRelationshipObject(obj)) {
    const oldId = obj.id as string
    for (const map of Object.values(allMaps)) {
      const newId = (map as IdMap).get(oldId)
      if (newId) return newId
    }
    // Not found in any map — return old ID (cross-brand ref or unknown)
    return oldId
  }

  // Plain object — recurse, stripping reserved keys
  const result: Record<string, unknown> = {}
  for (const [key, val] of Object.entries(obj)) {
    if (STRIP_KEYS.has(key)) continue
    result[key] = remapValue(val, allMaps)
  }
  return result
}
