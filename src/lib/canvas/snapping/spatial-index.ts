import { Quadtree, Circle, Rectangle } from '@timohausmann/quadtree-ts'
import type { Object as FabricObject } from 'fabric'
import { DEBUG } from './constants'

interface CacheEntry {
  objects: FabricObject[]
  timestamp: number
}

/**
 * Spatial index using quadtree for fast nearest-neighbor queries
 */
export class SpatialIndex {
  private tree: Quadtree<Rectangle<FabricObject>>
  private cache: Map<string, CacheEntry>
  private readonly maxCacheSize = 100
  private readonly cacheTTL = 16 // milliseconds (1 frame @ 60fps)

  constructor(width: number, height: number) {
    // Guard against zero/negative dimensions
    const safeWidth = Math.max(width, 1)
    const safeHeight = Math.max(height, 1)
    this.tree = new Quadtree({
      width: safeWidth,
      height: safeHeight,
      maxObjects: 8, // Sweet spot for 20-200 objects
      maxLevels: 5,
    })
    this.cache = new Map()
  }

  /**
   * Insert an object into the spatial index
   */
  insert(obj: FabricObject): void {
    const bounds = obj.getBoundingRect()
    const rect = new Rectangle({
      x: bounds.left,
      y: bounds.top,
      width: bounds.width,
      height: bounds.height,
      data: obj,
    })
    this.tree.insert(rect)
  }

  /**
   * Query nearby objects within a radius
   */
  queryNearby(obj: FabricObject, radius: number): FabricObject[] {
    const bounds = obj.getBoundingRect()
    const centerX = bounds.left + bounds.width / 2
    const centerY = bounds.top + bounds.height / 2
    const cacheKey = `${Math.round(centerX)},${Math.round(centerY)},${radius}`

    // Check cache
    const cached = this.cache.get(cacheKey)
    if (cached && Date.now() - cached.timestamp < this.cacheTTL) {
      return cached.objects
    }

    // Query quadtree
    const searchArea = new Circle({ x: centerX, y: centerY, r: radius })
    const candidates = this.tree.retrieve(searchArea)

    // Filter by actual distance and exclude self
    const results = candidates
      .filter((item) => item.data !== obj)
      .map((item) => {
        const targetObj = item.data as FabricObject
        const targetBounds = targetObj.getBoundingRect()
        const targetCenterX = targetBounds.left + targetBounds.width / 2
        const targetCenterY = targetBounds.top + targetBounds.height / 2
        const dx = centerX - targetCenterX
        const dy = centerY - targetCenterY
        const distance = Math.sqrt(dx * dx + dy * dy)
        return { obj: targetObj, distance }
      })
      .filter(({ distance }) => distance <= radius)
      .map(({ obj }) => obj)

    // Update cache with LRU eviction
    if (this.cache.size >= this.maxCacheSize) {
      const firstKey = this.cache.keys().next().value as string | undefined
      if (firstKey) {
        this.cache.delete(firstKey)
      }
    }
    this.cache.set(cacheKey, {
      objects: results,
      timestamp: Date.now(),
    })

    return results
  }

  /**
   * Clear the spatial index
   */
  clear(): void {
    this.tree.clear()
    this.cache.clear()
    DEBUG.log('spatial', 'Cleared spatial index and cache')
  }

  /**
   * Get cache statistics for debugging
   */
  getCacheStats() {
    return {
      size: this.cache.size,
      maxSize: this.maxCacheSize,
      utilization: Math.round((this.cache.size / this.maxCacheSize) * 100) + '%',
    }
  }

  /**
   * Rebuild the spatial index with new objects
   */
  rebuild(objects: FabricObject[], width?: number, height?: number): void {
    if (width && height) {
      this.tree = new Quadtree({
        width: Math.max(width, 1),
        height: Math.max(height, 1),
        maxObjects: 8,
        maxLevels: 5,
      })
    } else {
      this.tree.clear()
    }
    this.cache.clear() // Immediately invalidate cache on rebuild
    objects.forEach((obj) => this.insert(obj))
  }
}
