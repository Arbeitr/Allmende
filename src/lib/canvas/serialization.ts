/**
 * Extra Fabric object properties the template builder must persist.
 * Fabric's toObject() omits interaction flags, so layer locks and
 * component links would otherwise be lost on undo, save and reload.
 */
export const BUILDER_SERIALIZED_PROPS = [
  'name',
  'selectable',
  'evented',
  'hasControls',
  'hasBorders',
  'subTargetCheck',
  'componentId',
]
