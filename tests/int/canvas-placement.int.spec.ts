import { describe, it, expect } from 'vitest'
import { Group, Rect } from 'fabric'
import { alignOnTemplate, centerOnTemplate } from '@/lib/canvas/placement'

const template = { width: 1000, height: 600 }

const rect = (options: Partial<Rect> = {}) =>
  new Rect({ width: 400, height: 100, strokeWidth: 0, ...options })

const middle = (obj: Rect | Group) => {
  const { left, top, width, height } = obj.getBoundingRect()
  return { x: left + width / 2, y: top + height / 2 }
}

describe('centerOnTemplate', () => {
  it('centers new objects, whatever their origin', () => {
    const objects = [rect(), rect({ originX: 'left', originY: 'top' }), new Group([rect()])]

    for (const obj of objects) {
      centerOnTemplate(obj, template)
      expect(middle(obj)).toEqual({ x: 500, y: 300 })
    }
  })

  it('shifts by the offset used to cascade additions', () => {
    const obj = rect()
    centerOnTemplate(obj, template, 30)
    expect(middle(obj)).toEqual({ x: 530, y: 330 })
  })
})

describe('alignOnTemplate', () => {
  it('puts the visible bounds on the template edges, whatever the origin', () => {
    for (const obj of [rect(), rect({ originX: 'left', originY: 'top' })]) {
      alignOnTemplate(obj, template, 'left')
      alignOnTemplate(obj, template, 'bottom')
      expect(obj.getBoundingRect()).toMatchObject({ left: 0, top: 500 })

      alignOnTemplate(obj, template, 'right')
      alignOnTemplate(obj, template, 'middle')
      expect(obj.getBoundingRect()).toMatchObject({ left: 600, top: 250 })
    }
  })

  it('uses the bounds of a rotated object', () => {
    const obj = rect({ angle: 90 })
    alignOnTemplate(obj, template, 'left')
    alignOnTemplate(obj, template, 'top')
    const { left, top } = obj.getBoundingRect()
    expect(left).toBeCloseTo(0)
    expect(top).toBeCloseTo(0)
  })
})
