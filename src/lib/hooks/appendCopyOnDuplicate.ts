import type { FieldHook } from 'payload'

// Field hook for `hooks.beforeDuplicate`: "Social Icons" -> "Social Icons (Copy)" / "(Kopie)".
export const appendCopyOnDuplicate: FieldHook = ({ value, req }) => {
  if (typeof value !== 'string' || value.trim() === '') return value
  return `${value} (${req.t('general:copy')})`
}
