"use client"

// The drag-and-drop library, behind `lib/sortable`, which loads this file when
// the page is idle. Import that one, never this.
//
// It wraps @dnd-kit/react for pointer sorting: neighbours slide aside, the
// list auto-scrolls, a cancelled drag snaps back. Keyboard reordering is the
// components' own (⌥⇧ arrows and menu actions), so the library's keyboard
// sensor and its ARIA plugin are left out: that plugin would make sortable
// wrappers focusable and relabel tabs and links as "draggable".
import * as React from "react"
import {
  type CollisionDetector,
  CollisionPriority,
  CollisionType,
} from "@dnd-kit/abstract"
import {
  RestrictToHorizontalAxis,
  RestrictToVerticalAxis,
} from "@dnd-kit/abstract/modifiers"
import {
  Accessibility,
  AutoScroller,
  defaultPreset,
  type DragDropManager,
  Draggable,
  PointerActivationConstraints,
  PointerSensor,
} from "@dnd-kit/dom"
import { isSortable, Sortable } from "@dnd-kit/dom/sortable"
import {
  DragDropProvider,
  DragOverlay,
  useDragDropManager,
} from "@dnd-kit/react"

import {
  type BoardDragProviderProps,
  DEFAULT_GROUP,
  type DragItem,
  type DragItemOptions,
  type DragItems,
  DragItemsContext,
  type DragItemsListener,
  getRowCollisionValue,
  type SortableMove,
  type SortableProviderProps,
} from "@/registry/bases/__base__/lib/sortable"

const sensors = [
  PointerSensor.configure({
    // A mouse or pen drags after 4px of travel, so clicks stay clicks; touch
    // waits for a 250ms hold, so the list still scrolls under a finger.
    activationConstraints: (event) =>
      event.pointerType === "touch"
        ? [new PointerActivationConstraints.Delay({ value: 250, tolerance: 5 })]
        : [new PointerActivationConstraints.Distance({ value: 4 })],
    // Rows are links and buttons; only parts marked to be ignored (a close
    // button, an actions menu) never start a drag.
    preventActivation: (event) =>
      event.target instanceof Element &&
      event.target.closest("[data-sortable-ignore]") !== null,
  }),
]

// Plugins and modifiers are made once, so the provider's comparison on each
// render is a reference check: a provider around a virtual list (the Data
// Table) redraws with every scroll.
const sortablePlugins = defaultPreset.plugins.filter(
  (plugin) => plugin !== Accessibility
)
const boardPlugins = defaultPreset.plugins.filter(
  (plugin) => plugin !== Accessibility && plugin !== AutoScroller
)
const axisModifiers = {
  x: [RestrictToHorizontalAxis],
  y: [RestrictToVerticalAxis],
  none: [],
}

function getAxisModifiers(axis: "x" | "y" | undefined) {
  return axisModifiers[axis ?? "none"]
}

// A detector's input is typed for any draggable, and `isSortable` takes only
// the DOM library's classes, so this reads the sortable's index structurally.
function getSortableIndex(element: object | null) {
  return element && "index" in element && typeof element.index === "number"
    ? element.index
    : null
}

const detectCrossedRow: CollisionDetector = ({ dragOperation, droppable }) => {
  const rowIndex = getSortableIndex(droppable)
  const sourceIndex = getSortableIndex(dragOperation.source)
  if (!droppable.shape || rowIndex === null || sourceIndex === null) return null
  const value = getRowCollisionValue({
    pointerY: dragOperation.position.current.y,
    rowCenterY: droppable.shape.center.y,
    rowIndex,
    sourceIndex,
  })
  if (value === null) return null
  return {
    id: droppable.id,
    value,
    type: CollisionType.Collision,
    priority: CollisionPriority.Normal,
  }
}

// MARK: Items

/** What a list's item and a board's card have in common here. */
type Entity = {
  id: string | number
  element: Element | undefined
  handle: Element | undefined
  register: () => void
  unregister: () => void
}

/**
 * Keeps the library's entities in step with the items of a list. Each one is
 * made when its item appears, and changes in the same commit as the item, so
 * a new order is known before it's painted.
 */
function connectItems<T extends Entity>(
  manager: DragDropManager,
  create: (item: DragItem) => T,
  update: (entity: T, item: DragItem, previous: DragItemOptions) => void
): DragItemsListener {
  const entities = new Map<DragItem, T>()
  const isIdle = () => manager.dragOperation.status.idle
  return {
    add: (item) => {
      const entity = create(item)
      entities.set(item, entity)
      entity.register()
    },
    update: (item, previous) => {
      const entity = entities.get(item)
      if (!entity) return
      if (item.id !== previous.id) entity.id = item.id
      update(entity, item, previous)
    },
    setElement: (item) => {
      const entity = entities.get(item)
      if (!entity) return
      // React drops the ref of an element that is still there while it's
      // dragged.
      if (!item.element && entity.element?.isConnected && !isIdle()) return
      entity.element = item.element ?? undefined
    },
    setHandle: (item) => {
      const entity = entities.get(item)
      if (entity) entity.handle = item.handle ?? undefined
    },
    remove: (item) => {
      entities.get(item)?.unregister()
      entities.delete(item)
    },
  }
}

function createSortable(manager: DragDropManager, item: DragItem) {
  // Items only land among items of their own group. Moving into another
  // group re-parents the DOM node, which React can't follow; components
  // offer that move from a menu instead.
  const sortable: Sortable = new Sortable(
    {
      id: item.id,
      index: item.index,
      group: item.group,
      type: item.group,
      accept: item.group,
      disabled: item.isDisabled,
      collisionDetector: getDetector(item),
      element: item.element ?? undefined,
      handle: item.handle ?? undefined,
      register: false,
      effects: () => [
        () => item.onDraggingChange(sortable.isDragging || sortable.isDropping),
      ],
    },
    manager
  )
  return sortable
}

function getDetector({ hasVariableHeight }: DragItem) {
  return hasVariableHeight ? detectCrossedRow : undefined
}

function updateSortable(
  sortable: Sortable,
  item: DragItem,
  previous: DragItemOptions
) {
  // The library moves the index by itself during a drag, so one that the list
  // didn't change stays as it is.
  if (item.group !== previous.group || item.index !== previous.index) {
    sortable.group = item.group
    sortable.index = item.index
  }
  sortable.type = item.group
  sortable.accept = item.group
  sortable.disabled = item.isDisabled
  sortable.collisionDetector = getDetector(item)
}

function createDraggable(manager: DragDropManager, item: DragItem) {
  const draggable: Draggable = new Draggable(
    {
      id: item.id,
      disabled: item.isDisabled,
      element: item.element ?? undefined,
      register: false,
      effects: () => [() => item.onDraggingChange(draggable.isDragging)],
    },
    manager
  )
  return draggable
}

/** Gives the manager around it the items of the list beside it. */
function Items({ items, isBoard }: { items: DragItems; isBoard?: boolean }) {
  const manager = useDragDropManager()
  React.useLayoutEffect(() => {
    if (!manager) return
    return items.connect(
      isBoard
        ? connectItems(
            manager,
            (item) => createDraggable(manager, item),
            (draggable, item) => {
              draggable.disabled = item.isDisabled
            }
          )
        : connectItems(
            manager,
            (item) => createSortable(manager, item),
            updateSortable
          )
    )
  }, [items, isBoard, manager])
  return null
}

// MARK: Providers

/** Sorting for the list it's drawn beside. */
function SortableEngine({
  items,
  axis,
  onMove,
  onDraggingChange,
}: SortableProviderProps & { items: DragItems }) {
  return (
    <DragDropProvider
      sensors={sensors}
      plugins={sortablePlugins}
      modifiers={getAxisModifiers(axis)}
      onDragStart={() => onDraggingChange?.(true)}
      onDragEnd={(event) => {
        onDraggingChange?.(false)
        const { source } = event.operation
        if (event.canceled || !source || !isSortable(source)) return
        const move: SortableMove = {
          id: String(source.id),
          fromGroup: String(source.initialGroup ?? DEFAULT_GROUP),
          fromIndex: source.initialIndex,
          toGroup: String(source.group ?? DEFAULT_GROUP),
          toIndex: source.index,
        }
        if (
          move.fromGroup === move.toGroup &&
          move.fromIndex === move.toIndex
        ) {
          return
        }
        onMove(move)
      }}
    >
      <Items items={items} />
    </DragDropProvider>
  )
}

/** Dragging for the board it's drawn beside, with what follows the pointer. */
function BoardEngine({
  items,
  axis,
  renderOverlay,
  onStart,
  onMove,
  onEnd,
  onLand,
}: BoardDragProviderProps & { items: DragItems }) {
  return (
    <DragDropProvider
      sensors={sensors}
      plugins={boardPlugins}
      modifiers={getAxisModifiers(axis)}
      onDragStart={({ operation }) => {
        if (operation.source)
          onStart(
            String(operation.source.id),
            operation.position.current,
            operation.source.element ?? null
          )
      }}
      onDragMove={({ operation, to, by }) => {
        // The operation still holds the position before this move.
        const { x, y } = operation.position.current
        onMove(to ?? { x: x + (by?.x ?? 0), y: y + (by?.y ?? 0) })
      }}
      onDragEnd={({ operation, canceled }) =>
        onEnd(canceled ? null : operation.position.current)
      }
    >
      <Items items={items} isBoard />
      <DragOverlay
        dropAnimation={({ feedbackElement }) => onLand(feedbackElement)}
      >
        {(source) => (
          // The copy that follows the pointer isn't one of the items.
          <DragItemsContext value={null}>
            {renderOverlay(String(source.id))}
          </DragItemsContext>
        )}
      </DragOverlay>
    </DragDropProvider>
  )
}

export { BoardEngine, SortableEngine }
