import type { CollectionAfterChangeHook, Field } from 'payload'

type MediaId = number | string

function toId(value: unknown): MediaId | null {
  if (typeof value === 'number' || typeof value === 'string') return value
  if (value && typeof value === 'object' && 'id' in value) {
    return (value as { id: MediaId }).id
  }
  return null
}

export function collectMediaIds(fields: Field[], data: unknown, out: Set<MediaId>): void {
  if (!data || typeof data !== 'object') return
  const record = data as Record<string, unknown>

  for (const field of fields) {
    if (field.type === 'tabs') {
      for (const tab of field.tabs) {
        const scope = 'name' in tab && tab.name ? record[tab.name] : record
        collectMediaIds(tab.fields, scope, out)
      }
      continue
    }

    if (field.type === 'row' || field.type === 'collapsible') {
      collectMediaIds(field.fields, record, out)
      continue
    }

    if (!('name' in field) || !field.name) continue
    const value = record[field.name]
    if (value == null) continue

    if (field.type === 'upload' || field.type === 'relationship') {
      if (field.relationTo !== 'media') continue
      for (const item of Array.isArray(value) ? value : [value]) {
        const id = toId(item)
        if (id != null) out.add(id)
      }
    } else if (field.type === 'group') {
      collectMediaIds(field.fields, value, out)
    } else if (field.type === 'array' && Array.isArray(value)) {
      for (const row of value) collectMediaIds(field.fields, row, out)
    } else if (field.type === 'blocks' && Array.isArray(value)) {
      for (const row of value) {
        const block = field.blocks.find(
          (b) => b.slug === (row as { blockType?: string })?.blockType,
        )
        if (block) collectMediaIds(block.fields, row, out)
      }
    }
  }
}

/**
 * Copies the document's brand onto referenced media that has no brand yet.
 * Media visibility depends on Media.brand, so unbranded uploads would otherwise
 * be readable by every logged-in user. Never overwrites an existing brand.
 */
export function createSyncMediaBrandHook(
  getBrandId: (doc: Record<string, unknown>) => unknown = (doc) => doc.brand,
): CollectionAfterChangeHook {
  return async ({ doc, req, collection, context }) => {
    if (context?.skipMediaBrandSync) return doc

    const brandId = toId(getBrandId(doc))
    if (brandId == null) return doc

    const mediaIds = new Set<MediaId>()
    collectMediaIds(collection.fields, doc, mediaIds)
    if (mediaIds.size === 0) return doc

    try {
      await req.payload.update({
        collection: 'media',
        where: {
          and: [{ id: { in: [...mediaIds] } }, { brand: { exists: false } }],
        },
        data: { brand: brandId as number },
        depth: 0,
        overrideAccess: true,
        context: { skipMediaBrandSync: true },
        req,
      })
    } catch (error) {
      req.payload.logger.error({ err: error, msg: 'syncMediaBrand failed' })
    }

    return doc
  }
}

export const syncMediaBrand = createSyncMediaBrandHook()
export const syncMediaBrandFromSelf = createSyncMediaBrandHook((doc) => doc.id)
