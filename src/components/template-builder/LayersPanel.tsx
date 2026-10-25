'use client'

import { useState, useEffect } from 'react'
import { useTranslations } from 'next-intl'
import {
  IconGripVertical,
  IconEye,
  IconEyeOff,
  IconLock,
  IconLockOpen,
  IconTrash,
  IconCopy,
  IconTypography,
  IconRectangle,
  IconCircle,
  IconLine,
  IconPhoto,
  IconFolder,
  IconChevronRight,
  IconChevronDown,
} from '@tabler/icons-react'
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
  DragOverlay,
  DragStartEvent,
  useDroppable,
} from '@dnd-kit/core'
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { useBuilder, type ObjectInfo } from './BuilderContext'

function getObjectIcon(type: string) {
  switch (type) {
    case 'i-text':
    case 'text':
    case 'textbox':
      return <IconTypography className="h-4 w-4" />
    case 'rect':
      return <IconRectangle className="h-4 w-4" />
    case 'circle':
    case 'ellipse':
      return <IconCircle className="h-4 w-4" />
    case 'line':
      return <IconLine className="h-4 w-4" />
    case 'image':
      return <IconPhoto className="h-4 w-4" />
    case 'Group':
    case 'group':
      return <IconFolder className="h-4 w-4" />
    default:
      return <IconRectangle className="h-4 w-4" />
  }
}

interface SortableLayerItemProps {
  object: ObjectInfo
  isSelected: boolean
  selectedChildId: string | null
  onSelect: () => void
  onSelectChild: (childId: string) => void
  onToggleVisibility: () => void
  onToggleLock: () => void
  onDelete: () => void
  onDuplicate: () => void
}

function SortableLayerItem({
  object,
  isSelected,
  selectedChildId,
  onSelect,
  onSelectChild,
  onToggleVisibility,
  onToggleLock,
  onDelete,
  onDuplicate,
}: SortableLayerItemProps) {
  const t = useTranslations('templateBuilder.builder.layers')
  const [expanded, setExpanded] = useState(false)
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: object.id,
  })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  }

  const hasChildren = object.children && object.children.length > 0

  return (
    <div ref={setNodeRef} style={style} className="overflow-hidden">
      <div
        className={cn(
          'group flex min-w-0 items-center gap-2 rounded-md border px-2 py-1.5 text-sm transition-colors',
          isSelected
            ? 'border-primary bg-primary/10'
            : 'border-transparent hover:border-border hover:bg-muted/50',
          isDragging && 'opacity-30',
          !object.visible && 'opacity-50',
        )}
      >
        {/* Drag handle */}
        <button
          className="flex-shrink-0 cursor-grab touch-none text-muted-foreground hover:text-foreground"
          aria-label={t('reorder')}
          {...attributes}
          {...listeners}
        >
          <IconGripVertical className="h-4 w-4" />
        </button>

        {/* Expand/collapse for groups */}
        {hasChildren ? (
          <button
            className="text-muted-foreground hover:text-foreground"
            aria-label={t('toggleGroup')}
            aria-expanded={expanded}
            onClick={(e) => {
              e.stopPropagation()
              setExpanded(!expanded)
            }}
          >
            {expanded ? (
              <IconChevronDown className="h-3.5 w-3.5" />
            ) : (
              <IconChevronRight className="h-3.5 w-3.5" />
            )}
          </button>
        ) : null}

        {/* Icon and name */}
        <button
          className="flex min-w-0 flex-1 items-center gap-2 overflow-hidden text-left"
          onClick={onSelect}
        >
          <span className="flex-shrink-0 text-muted-foreground">{getObjectIcon(object.type)}</span>
          <span className="block truncate">{object.name}</span>
        </button>

        {/* Actions - visible on hover or keyboard focus */}
        <div className="hidden flex-shrink-0 items-center gap-0.5 group-focus-within:flex group-hover:flex">
          <Button
            variant="ghost"
            size="icon"
            className="h-6 w-6"
            aria-label={t('visibility')}
            aria-pressed={!object.visible}
            onClick={(e) => {
              e.stopPropagation()
              onToggleVisibility()
            }}
          >
            {object.visible ? (
              <IconEye className="h-3.5 w-3.5" />
            ) : (
              <IconEyeOff className="h-3.5 w-3.5" />
            )}
          </Button>

          <Button
            variant="ghost"
            size="icon"
            className="h-6 w-6"
            aria-label={t('lock')}
            aria-pressed={object.locked}
            onClick={(e) => {
              e.stopPropagation()
              onToggleLock()
            }}
          >
            {object.locked ? (
              <IconLock className="h-3.5 w-3.5" />
            ) : (
              <IconLockOpen className="h-3.5 w-3.5" />
            )}
          </Button>

          <Button
            variant="ghost"
            size="icon"
            className="h-6 w-6"
            aria-label={t('duplicate')}
            onClick={(e) => {
              e.stopPropagation()
              onDuplicate()
            }}
          >
            <IconCopy className="h-3.5 w-3.5" />
          </Button>
        </div>

        {/* Delete button - always visible */}
        <Button
          variant="ghost"
          size="icon"
          className="h-6 w-6 flex-shrink-0 text-destructive hover:bg-destructive/10 hover:text-destructive"
          aria-label={t('delete')}
          onClick={(e) => {
            e.stopPropagation()
            onDelete()
          }}
        >
          <IconTrash className="h-3.5 w-3.5" />
        </Button>
      </div>

      {/* Children (group contents) */}
      {hasChildren && expanded && (
        <div className="ml-6 mt-0.5 flex flex-col gap-0.5 border-l pl-2">
          {object.children!.map((child) => (
            <button
              key={child.id}
              className={cn(
                'flex w-full min-w-0 items-center gap-2 rounded-md px-2 py-1 text-left text-xs transition-colors',
                selectedChildId === child.id
                  ? 'bg-primary/10 text-foreground'
                  : 'text-muted-foreground hover:bg-muted/50 hover:text-foreground',
              )}
              onClick={() => onSelectChild(child.id)}
            >
              <span>{getObjectIcon(child.type)}</span>
              <span className="truncate">{child.name}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

// Static layer item for drag overlay (no sortable functionality)
function DragOverlayItem({ object }: { object: ObjectInfo }) {
  return (
    <div className="flex items-center gap-2 rounded-md border border-primary bg-card px-2 py-1.5 text-sm shadow-xl ring-2 ring-primary/20">
      <IconGripVertical className="h-4 w-4 text-muted-foreground" />
      <span className="text-muted-foreground">{getObjectIcon(object.type)}</span>
      <span className="truncate">{object.name}</span>
    </div>
  )
}

// Drop zone for deleting layers
function DeleteDropZone({ isActive }: { isActive: boolean }) {
  const t = useTranslations('templateBuilder.builder.layers')
  const { setNodeRef, isOver } = useDroppable({
    id: 'delete-zone',
  })

  return (
    <div
      ref={setNodeRef}
      className={cn(
        'mx-2 mb-2 flex items-center justify-center gap-2 rounded-lg border-2 border-dashed p-4 transition-all',
        isOver
          ? 'border-destructive bg-destructive/20 text-destructive'
          : isActive
            ? 'border-destructive/50 bg-destructive/10 text-destructive/70'
            : 'border-muted-foreground/30 text-muted-foreground',
      )}
    >
      <IconTrash className={cn('h-5 w-5', isOver && 'animate-bounce')} />
      <span className="text-sm font-medium">
        {isOver ? t('releaseToDelete') : t('dragToDelete')}
      </span>
    </div>
  )
}
export function LayersPanel() {
  const t = useTranslations('templateBuilder.builder.layers')
  const {
    canvas,
    objects,
    selectedObjectId,
    setSelectedObjectId,
    deleteObject,
    duplicateObject,
    setHasUnsavedChanges,
    refreshObjects,
    captureHistory,
  } = useBuilder()

  const [activeId, setActiveId] = useState<string | null>(null)

  // Force refresh objects when component mounts or canvas changes
  useEffect(() => {
    if (canvas && objects.length === 0) {
      // If we have a canvas but no objects in state, force a refresh
      // This handles cases where the canvas loaded but objects weren't updated
      const canvasObjects = canvas.getObjects()
      if (canvasObjects.length > 0) {
        refreshObjects()
      }
    }
  }, [canvas, objects.length, refreshObjects])

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  )

  const handleSelect = (id: string) => {
    if (!canvas) return

    // Search top-level objects and inside groups
    for (const obj of canvas.getObjects()) {
      if ((obj as any).name === id) {
        canvas.setActiveObject(obj)
        canvas.renderAll()
        setSelectedObjectId(id)
        return
      }
      // Search inside groups
      if ('_objects' in obj && Array.isArray((obj as any)._objects)) {
        const child = (obj as any)._objects.find((c: any) => c.name === id)
        if (child) {
          canvas.setActiveObject(child)
          canvas.renderAll()
          setSelectedObjectId(id)
          return
        }
      }
    }
  }

  const handleToggleVisibility = (id: string) => {
    if (!canvas) return

    const obj = canvas.getObjects().find((o: any) => o.name === id)
    if (obj) {
      obj.set('visible', !obj.visible)
      canvas.renderAll()
      setHasUnsavedChanges(true)
      refreshObjects()
      captureHistory('Toggle visibility', true)
    }
  }

  const handleToggleLock = (id: string) => {
    if (!canvas) return

    const obj = canvas.getObjects().find((o: any) => o.name === id)
    if (obj) {
      const isLocked = !obj.selectable
      obj.set({
        selectable: isLocked,
        evented: isLocked,
        hasControls: isLocked,
        hasBorders: isLocked,
      })
      canvas.renderAll()
      setHasUnsavedChanges(true)
      refreshObjects()
      captureHistory('Toggle lock', true)
    }
  }

  const handleDragStart = (event: DragStartEvent) => {
    setActiveId(event.active.id as string)
  }

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event
    setActiveId(null)

    if (!over || !canvas) return

    // Check if dropped on delete zone
    if (over.id === 'delete-zone') {
      deleteObject(active.id as string)
      return
    }
    if (active.id === over.id) return

    const canvasObjects = canvas.getObjects()
    const oldIndex = canvasObjects.findIndex((o: any) => o.name === active.id)
    const newIndex = canvasObjects.findIndex((o: any) => o.name === over.id)

    if (oldIndex === -1 || newIndex === -1) return

    // moveObjectTo avoids remove+add events, which would record an intermediate history state
    canvas.moveObjectTo(canvasObjects[oldIndex], newIndex)

    canvas.renderAll()
    setHasUnsavedChanges(true)
    refreshObjects()
    captureHistory('Reorder', true)
  }

  // Reverse objects so top layer is first in list
  const sortedObjects = [...objects].reverse()
  const activeObject = activeId ? objects.find((o) => o.id === activeId) : null

  return (
    <div className="flex h-full flex-col">
      <div className="border-b px-4 py-3">
        <h3 className="font-semibold">{t('title')}</h3>
        <p className="text-xs text-muted-foreground">{t('description')}</p>
      </div>

      {sortedObjects.length === 0 ? (
        <div className="flex-1 flex items-center justify-center">
          <div className="py-8 text-center text-sm text-muted-foreground">{t('empty')}</div>
        </div>
      ) : (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragStart={handleDragStart}
          onDragEnd={handleDragEnd}
        >
          <div className="flex-1 overflow-y-auto overflow-x-hidden">
            <div className="p-2">
              <SortableContext
                items={sortedObjects.map((o) => o.id)}
                strategy={verticalListSortingStrategy}
              >
                <div className="flex flex-col gap-1 overflow-hidden">
                  {sortedObjects.map((object) => (
                    <SortableLayerItem
                      key={object.id}
                      object={object}
                      isSelected={selectedObjectId === object.id}
                      selectedChildId={selectedObjectId}
                      onSelect={() => handleSelect(object.id)}
                      onSelectChild={(childId) => handleSelect(childId)}
                      onToggleVisibility={() => handleToggleVisibility(object.id)}
                      onToggleLock={() => handleToggleLock(object.id)}
                      onDelete={() => deleteObject(object.id)}
                      onDuplicate={() => duplicateObject(object.id)}
                    />
                  ))}
                </div>
              </SortableContext>
            </div>
          </div>

          <DeleteDropZone isActive={!!activeId} />

          <DragOverlay dropAnimation={null}>
            {activeObject ? <DragOverlayItem object={activeObject} /> : null}
          </DragOverlay>
        </DndContext>
      )}
    </div>
  )
}
