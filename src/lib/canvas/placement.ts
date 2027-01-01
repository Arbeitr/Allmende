import { Point, type FabricObject } from 'fabric'

/**
 * Put the middle of an object on the middle of the template. Works with any origin: Fabric 7
 * positions objects by their centre by default, loaded templates may use their top left corner.
 */
export function centerOnTemplate(
  obj: FabricObject,
  template: { width: number; height: number },
  offset = 0,
) {
  obj.setPositionByOrigin(
    new Point(template.width / 2 + offset, template.height / 2 + offset),
    'center',
    'center',
  )
  obj.setCoords()
}

export type Alignment = 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom'

/** Move the visible bounds of an object to an edge or axis of the template, whatever its origin. */
export function alignOnTemplate(
  obj: FabricObject,
  template: { width: number; height: number },
  alignment: Alignment,
) {
  obj.setCoords()
  const box = obj.getBoundingRect()
  const [axis, start, size, space] =
    alignment === 'left' || alignment === 'center' || alignment === 'right'
      ? (['left', box.left, box.width, template.width] as const)
      : (['top', box.top, box.height, template.height] as const)
  const share =
    alignment === 'left' || alignment === 'top'
      ? 0
      : alignment === 'right' || alignment === 'bottom'
        ? 1
        : 0.5

  obj.set(axis, obj[axis] + (space - size) * share - start)
  obj.setCoords()
}
