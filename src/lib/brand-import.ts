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
 * (has id + filename + mimeType — works for both numeric and string ids).
 */
function isMediaObject(obj: Record<string, unknown>): boolean {
  return (
    (typeof obj.id === 'string' || typeof obj.id === 'number') &&
    typeof obj.filename === 'string' &&
    typeof obj.mimeType === 'string'
  )
}

/**
 * Recursively remaps a value from an exported brand document so it is safe
 * to use in a `payload.create()` call on the target instance:
 *
 * - Strips `id`, `createdAt`, `updatedAt` from objects
 * - Replaces populated media objects with just the new media ID string
 * - Replaces other populated relationship objects with the new ID string
 *   ONLY when the old ID is found in one of the allMaps entries
 * - Objects whose id is NOT found in any map are treated as sub-documents
 *   (array row items, nested groups) and are recursed into normally
 * - Recurses into arrays and nested objects
 */
export function remapValue(value: unknown, allMaps: AllIdMaps): unknown {
  if (value === null || value === undefined) return value
  if (typeof value !== 'object') return value

  if (Array.isArray(value)) {
    return value.map((item) => remapValue(item, allMaps))
  }

  const obj = value as Record<string, unknown>

  // Handle populated media objects — return just the new ID.
  // If the media file wasn't uploaded (e.g. missing from ZIP), return null
  // so the field is left empty rather than pointing to a stale foreign-key ID.
  if (isMediaObject(obj)) {
    const oldId = String(obj.id)
    return allMaps.media.get(oldId) ?? null
  }

  // If this object has an id, check whether it corresponds to a known entity.
  // Payload PostgreSQL child-table rows (array items, blocks) also carry string
  // uuid ids, but those will never appear in any allMaps entry.
  // Only collapse to an ID string when the lookup actually succeeds.
  if (typeof obj.id === 'string' || typeof obj.id === 'number') {
    const oldId = String(obj.id)
    for (const map of Object.values(allMaps)) {
      const newId = (map as IdMap).get(oldId)
      if (newId) return newId
    }
    // id not found in any map → sub-document (array item / nested group),
    // fall through to plain-object processing below
  }

  // Plain object — recurse, stripping reserved keys
  const result: Record<string, unknown> = {}
  for (const [key, val] of Object.entries(obj)) {
    if (STRIP_KEYS.has(key)) continue
    result[key] = remapValue(val, allMaps)
  }
  return result
}

/**
 * Moves pre-#65 `affiliationSymbols.symbols` from older exports into `examples`.
 */
export function normalizeLegacyIconography(doc: Record<string, unknown>): Record<string, unknown> {
  const group = doc.affiliationSymbols as Record<string, unknown> | null | undefined
  const symbols = group?.symbols
  if (!group || !Array.isArray(symbols)) return doc

  const restGroup = { ...group }
  delete restGroup.symbols
  const examples = Array.isArray(doc.examples) ? doc.examples : []
  const migrated = (symbols as Record<string, unknown>[]).map((s) => ({
    name: s.name,
    file: s.symbol,
    category: s.purpose ?? null,
    usage: s.usage ?? null,
  }))

  return { ...doc, examples: [...examples, ...migrated], affiliationSymbols: restGroup }
}

/**
 * Parses a legacy free-text length ("24px", "1.5rem", "8") into a number + unit.
 * Percentages and other expressions have no fixed-unit equivalent and return null.
 */
export function parseLegacyLength(
  text: unknown,
): { value: number; unit: 'px' | 'mm' | 'pt' | 'rem' } | null {
  if (typeof text === 'number' && Number.isFinite(text)) return { value: text, unit: 'px' }
  if (typeof text !== 'string') return null
  const match = /^\s*(-?\d*\.?\d+)\s*(px|mm|pt|rem|em)?\s*$/i.exec(text)
  if (!match) return null
  const unit = (match[2] ?? 'px').toLowerCase()
  return {
    value: Number(match[1]),
    unit: unit === 'em' ? 'rem' : (unit as 'px' | 'mm' | 'pt' | 'rem'),
  }
}

const toPx = (text: unknown): number | undefined => {
  const parsed = parseLegacyLength(text)
  if (!parsed) return undefined
  return parsed.unit === 'rem' ? parsed.value * 16 : parsed.value
}

/**
 * Converts pre-#66 layout systems (single web grid, top-level breakpoints,
 * text spacing values) from older exports into the `grids` structure.
 */
export function normalizeLegacyLayoutSystem(doc: Record<string, unknown>): Record<string, unknown> {
  const specs = doc.gridSpecifications as Record<string, unknown> | null | undefined
  const legacyBreakpoints = Array.isArray(doc.breakpoints)
    ? (doc.breakpoints as Record<string, unknown>[])
    : []
  const spacing = Array.isArray(doc.spacingScale)
    ? (doc.spacingScale as Record<string, unknown>[])
    : null

  const hasLegacyGrid =
    !!specs &&
    (specs.columns != null ||
      specs.gutterSize != null ||
      specs.marginSize != null ||
      specs.maxWidth != null)
  const needsGrid = !Array.isArray(doc.grids) && (hasLegacyGrid || legacyBreakpoints.length > 0)

  const result: Record<string, unknown> = { ...doc }
  delete result.gridSpecifications
  delete result.breakpoints

  if (needsGrid) {
    const margin = toPx(specs?.marginSize)
    result.grids = [
      {
        name: 'Web Grid',
        medium: 'screen',
        width: 1440,
        height: 900,
        unit: 'px',
        columns: { count: specs?.columns ?? null, gutter: toPx(specs?.gutterSize) },
        margins: margin === undefined ? undefined : { left: margin, right: margin },
        maxContentWidth: toPx(specs?.maxWidth),
        breakpoints: legacyBreakpoints.map((bp) => ({
          name: bp.name,
          minWidth: bp.minWidth,
          maxWidth: bp.maxWidth,
          columns: bp.columns,
          gutter: toPx(bp.gutterSize),
          margin: toPx(bp.marginSize),
        })),
      },
    ]
  }

  if (spacing) {
    result.spacingScale = spacing.map((token) => {
      if (typeof token.value === 'number') return token
      const parsed = parseLegacyLength(token.value)
      return { ...token, value: parsed?.value ?? null, unit: parsed?.unit ?? 'px' }
    })
  }

  return result
}

/**
 * Like remapValue but always treats the top-level value as a document —
 * strips reserved keys and recurses into fields without collapsing to an ID.
 * Use this for the Brand document itself (which carries an `id` that must not
 * be resolved against the ID maps).
 */
export function remapDoc(
  doc: Record<string, unknown>,
  allMaps: AllIdMaps,
): Record<string, unknown> {
  const result: Record<string, unknown> = {}
  for (const [key, val] of Object.entries(doc)) {
    if (STRIP_KEYS.has(key)) continue
    result[key] = remapValue(val, allMaps)
  }
  return result
}
