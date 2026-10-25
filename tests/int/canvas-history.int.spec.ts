import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { CanvasHistoryManager } from '../../src/lib/canvas-history'

describe('CanvasHistoryManager', () => {
  let manager: CanvasHistoryManager

  beforeEach(() => {
    vi.useFakeTimers()
    manager = new CanvasHistoryManager({ maxStates: 5, captureDelay: 500 })
  })

  afterEach(() => {
    manager.dispose()
    vi.useRealTimers()
  })

  const makeCanvasData = (label: string) => ({ objects: [{ type: 'rect', name: label }] })
  const makeConfigs = (label: string) => ({ [label]: { locked: false, label } })

  describe('basic capture/undo/redo cycle', () => {
    it('should capture and undo/redo states', () => {
      manager.init(makeCanvasData('init'), makeConfigs('init'))

      manager.capture(makeCanvasData('a'), makeConfigs('a'), 'add-a', true)
      manager.capture(makeCanvasData('b'), makeConfigs('b'), 'add-b', true)

      expect(manager.canUndo()).toBe(true)
      expect(manager.canRedo()).toBe(false)

      const undone = manager.undo()
      expect(undone).not.toBeNull()
      expect(undone!.operationName).toBe('add-a')
      expect(manager.canRedo()).toBe(true)

      const redone = manager.redo()
      expect(redone).not.toBeNull()
      expect(redone!.operationName).toBe('add-b')
    })

    it('should return null when nothing to undo/redo', () => {
      manager.init(makeCanvasData('init'), makeConfigs('init'))
      expect(manager.undo()).toBeNull()
      expect(manager.redo()).toBeNull()
    })

    it('should clear future on new capture after undo', () => {
      manager.init(makeCanvasData('init'), makeConfigs('init'))
      manager.capture(makeCanvasData('a'), makeConfigs('a'), 'a', true)
      manager.capture(makeCanvasData('b'), makeConfigs('b'), 'b', true)

      manager.undo() // back to 'a'
      expect(manager.canRedo()).toBe(true)

      // New capture should clear the redo stack
      manager.capture(makeCanvasData('c'), makeConfigs('c'), 'c', true)
      expect(manager.canRedo()).toBe(false)
    })
  })

  describe('deep clone verification', () => {
    it('should deep clone elementConfigs on init', () => {
      const configs = { obj1: { locked: false, nested: { color: 'red' } } }
      manager.init(makeCanvasData('init'), configs)

      // Mutate original — should NOT affect stored state
      configs.obj1.nested.color = 'blue'

      const state = manager.undo() // no undo available, but let's check via capture+undo
      manager.capture(makeCanvasData('a'), { obj1: { locked: true } }, 'a', true)
      const restored = manager.undo()
      expect(restored).not.toBeNull()
      expect(restored!.elementConfigs.obj1.nested.color).toBe('red')
    })

    it('should deep clone elementConfigs on capture', () => {
      manager.init(makeCanvasData('init'), makeConfigs('init'))

      const configs = { obj1: { locked: false, nested: { color: 'red' } } }
      manager.capture(makeCanvasData('a'), configs, 'a', true)

      // Mutate original — should NOT affect stored state
      configs.obj1.nested.color = 'blue'

      manager.capture(makeCanvasData('b'), makeConfigs('b'), 'b', true)
      const restored = manager.undo()
      expect(restored).not.toBeNull()
      expect(restored!.elementConfigs.obj1.nested.color).toBe('red')
    })
  })

  describe('max states enforcement', () => {
    it('should drop oldest states when exceeding maxStates', () => {
      manager.init(makeCanvasData('init'), makeConfigs('init'))

      // Capture 6 states (maxStates is 5)
      for (let i = 0; i < 6; i++) {
        manager.capture(makeCanvasData(`s${i}`), makeConfigs(`s${i}`), `op-${i}`, true)
      }

      // Should only be able to undo 5 times (maxStates)
      let undoCount = 0
      while (manager.undo()) undoCount++
      expect(undoCount).toBe(5)
    })
  })

  describe('debounced capture', () => {
    it('should debounce non-immediate captures', () => {
      manager.init(makeCanvasData('init'), makeConfigs('init'))

      // Rapid non-immediate captures — only last should stick
      manager.capture(makeCanvasData('a'), makeConfigs('a'), 'a')
      manager.capture(makeCanvasData('b'), makeConfigs('b'), 'b')
      manager.capture(makeCanvasData('c'), makeConfigs('c'), 'c')

      // Before timer fires, nothing is committed yet (but a pending edit is undoable)
      expect(manager.getStats().pastStates).toBe(0)
      expect(manager.canUndo()).toBe(true)

      // Advance past debounce delay
      vi.advanceTimersByTime(600)

      expect(manager.canUndo()).toBe(true)
      const undone = manager.undo()
      expect(undone!.operationName).toBeUndefined() // init has no operationName
    })

    it('should capture immediately when immediate=true', () => {
      manager.init(makeCanvasData('init'), makeConfigs('init'))

      manager.capture(makeCanvasData('a'), makeConfigs('a'), 'a', true)
      expect(manager.canUndo()).toBe(true)
    })
  })

  describe('dispose during pending timer', () => {
    it('should clear pending timer on dispose', () => {
      manager.init(makeCanvasData('init'), makeConfigs('init'))

      // Start a debounced capture
      manager.capture(makeCanvasData('a'), makeConfigs('a'), 'a')

      // Dispose before timer fires
      manager.dispose()

      // Advance time — should NOT throw or capture
      vi.advanceTimersByTime(1000)

      // Manager is cleared
      expect(manager.canUndo()).toBe(false)
      expect(manager.canRedo()).toBe(false)
    })
  })

  describe('stats reporting', () => {
    it('should report accurate stats', () => {
      manager.init(makeCanvasData('init'), makeConfigs('init'))
      manager.capture(makeCanvasData('a'), makeConfigs('a'), 'add-rect', true)
      manager.capture(makeCanvasData('b'), makeConfigs('b'), 'add-text', true)

      const stats = manager.getStats()
      expect(stats.pastStates).toBe(2)
      expect(stats.futureStates).toBe(0)
      expect(stats.canUndo).toBe(true)
      expect(stats.canRedo).toBe(false)
      expect(stats.currentOperation).toBe('add-text')

      manager.undo()
      const stats2 = manager.getStats()
      expect(stats2.pastStates).toBe(1)
      expect(stats2.futureStates).toBe(1)
      expect(stats2.canRedo).toBe(true)
    })
  })

  describe('drag batching', () => {
    it('should use debounced capture during drag', () => {
      manager.init(makeCanvasData('init'), makeConfigs('init'))
      manager.startDrag()

      manager.capture(makeCanvasData('pos1'), makeConfigs('pos1'), 'move')
      manager.capture(makeCanvasData('pos2'), makeConfigs('pos2'), 'move')

      // Not committed yet (debounced)
      expect(manager.getStats().pastStates).toBe(0)

      manager.endDrag()
      vi.advanceTimersByTime(600)

      // Now the final position should be captured
      expect(manager.getStats().pastStates).toBe(1)
      expect(manager.canUndo()).toBe(true)
    })
  })

  describe('pending capture vs undo/redo', () => {
    it('undo commits a pending edit first, then undoes exactly that edit', () => {
      manager.init(makeCanvasData('init'), makeConfigs('init'))
      manager.capture(makeCanvasData('a'), makeConfigs('a'), 'a', true)
      manager.capture(makeCanvasData('b'), makeConfigs('b'), 'b')

      const restored = manager.undo()
      expect(restored!.operationName).toBe('a')
      expect(manager.canRedo()).toBe(true)
    })

    it('a pending capture does not fire after undo and wipe the redo stack', () => {
      manager.init(makeCanvasData('init'), makeConfigs('init'))
      manager.capture(makeCanvasData('a'), makeConfigs('a'), 'a')

      manager.undo()
      vi.advanceTimersByTime(1000)

      expect(manager.canRedo()).toBe(true)
      expect(manager.redo()!.operationName).toBe('a')
    })

    it('notifies onChange when a debounced capture commits', () => {
      const onChange = vi.fn()
      manager.setOnChange(onChange)
      manager.init(makeCanvasData('init'), makeConfigs('init'))
      onChange.mockClear()

      manager.capture(makeCanvasData('a'), makeConfigs('a'), 'a')
      expect(onChange).not.toHaveBeenCalled()

      vi.advanceTimersByTime(600)
      expect(onChange).toHaveBeenCalledTimes(1)
    })

    it('init discards a pending capture from before the reset', () => {
      manager.init(makeCanvasData('init'), makeConfigs('init'))
      manager.capture(makeCanvasData('a'), makeConfigs('a'), 'a')

      manager.init(makeCanvasData('loaded'), makeConfigs('loaded'))
      vi.advanceTimersByTime(1000)

      expect(manager.canUndo()).toBe(false)
    })
  })
})
