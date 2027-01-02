"use client"

// The one drag-and-drop adapter. Tab Strip, App Nav, Kanban and the Data
// Table import this file, never the library, so changing the library touches
// only this file and its engine.
//
// The library is large and nothing it does shows until a drag, so it lives in
// `sortable-engine`, which loads when the page is idle, and only where
// something can be dragged. This file keeps what the lists are made of: each
// item tells its provider what it is and which element it's drawn in, and the
// engine reads them when it arrives. It sits beside the list and draws
// nothing around it, so its arrival never redraws a row.
import * as React from "react"

import {
  defer,
  onIdle,
  useDeferred,
} from "@/registry/bases/__base__/lib/deferred"

export type SortableMove = {
  id: string
  fromGroup: string
  fromIndex: number
  toGroup: string
  toIndex: number
}

const DEFAULT_GROUP = "default"

// MARK: The items of a list

/** One item that drags, as its component describes it. */
type DragItem = {
  id: string
  index: number
  group: string
  isDisabled: boolean
  hasVariableHeight: boolean
  element: Element | null
  handle: Element | null
  /** Tells the component that its item is being dragged, or landing. */
  onDraggingChange: (isDragging: boolean) => void
}

type DragItemOptions = Pick<
  DragItem,
  "id" | "index" | "group" | "isDisabled" | "hasVariableHeight"
>

/** What the engine does as the items of a list come, change and go. */
type DragItemsListener = {
  add: (item: DragItem) => void
  update: (item: DragItem, previous: DragItemOptions) => void
  setElement: (item: DragItem) => void
  setHandle: (item: DragItem) => void
  remove: (item: DragItem) => void
}

type DragItems = {
  add: (item: DragItem) => () => void
  update: (item: DragItem, options: DragItemOptions) => void
  setElement: (item: DragItem, element: Element | null) => void
  setHandle: (item: DragItem, handle: Element | null) => void
  /** Hands every item to the engine, now and as they change. */
  connect: (listener: DragItemsListener) => () => void
  /** Whether any of them has been draggable, so the engine is worth loading. */
  isNeeded: () => boolean
  subscribe: (listener: () => void) => () => void
}

function createDragItems(): DragItems {
  const items = new Set<DragItem>()
  const listeners = new Set<() => void>()
  let engine: DragItemsListener | null = null
  let isNeeded = false
  const need = (item: DragItem) => {
    if (isNeeded || item.isDisabled) return
    isNeeded = true
    for (const listener of listeners) listener()
  }
  return {
    add: (item) => {
      items.add(item)
      engine?.add(item)
      need(item)
      return () => {
        items.delete(item)
        engine?.remove(item)
      }
    },
    update: (item, options) => {
      const previous = { ...item }
      Object.assign(item, options)
      if (!items.has(item)) return
      engine?.update(item, previous)
      need(item)
    },
    setElement: (item, element) => {
      item.element = element
      engine?.setElement(item)
    },
    setHandle: (item, handle) => {
      item.handle = handle
      engine?.setHandle(item)
    },
    connect: (listener) => {
      engine = listener
      for (const item of items) listener.add(item)
      return () => {
        for (const item of items) listener.remove(item)
        engine = null
      }
    },
    isNeeded: () => isNeeded,
    subscribe: (listener) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
  }
}

const DragItemsContext = React.createContext<DragItems | null>(null)

const dragEngine = defer(
  () => import("@/registry/bases/__base__/lib/sortable-engine")
)

/** A provider's items, with the engine once it's here and has something to do. */
function useDragItems() {
  const [items] = React.useState(createDragItems)
  const isNeeded = React.useSyncExternalStore(
    items.subscribe,
    items.isNeeded,
    isNeverNeeded
  )
  const engine = useDeferred(dragEngine)
  // A drag has nothing to show in the meantime, so this one loads on any
  // connection.
  React.useEffect(() => {
    if (isNeeded && !dragEngine.get()) return onIdle(dragEngine.load)
  }, [isNeeded])
  return { items, engine: isNeeded ? engine : null }
}

const isNeverNeeded = () => false

/** One item's place among its provider's, and the refs of its elements. */
function useDragItem(options: DragItemOptions) {
  const items = React.useContext(DragItemsContext)
  const [isDragging, setDragging] = React.useState(false)
  const [item] = React.useState<DragItem>(() => ({
    ...options,
    element: null,
    handle: null,
    onDraggingChange: setDragging,
  }))
  const { id, index, group, isDisabled, hasVariableHeight } = options
  React.useLayoutEffect(() => {
    items?.update(item, { id, index, group, isDisabled, hasVariableHeight })
  }, [items, item, id, index, group, isDisabled, hasVariableHeight])
  React.useLayoutEffect(() => items?.add(item), [items, item])
  const attach = React.useCallback(
    (element: Element | null) => items?.setElement(item, element),
    [items, item]
  )
  const attachHandle = React.useCallback(
    (element: Element | null) => items?.setHandle(item, element),
    [items, item]
  )
  return { attach, attachHandle, isDragging }
}

// MARK: Lists

type SortableProviderProps = {
  /** Lock movement to one axis. */
  axis?: "x" | "y"
  /** Called once per drop that changed the order. */
  onMove: (move: SortableMove) => void
  onDraggingChange?: (isDragging: boolean) => void
}

function SortableProvider({
  children,
  ...props
}: SortableProviderProps & { children: React.ReactNode }) {
  const { items, engine } = useDragItems()
  return (
    <DragItemsContext value={items}>
      {children}
      {engine && <engine.SortableEngine items={items} {...props} />}
    </DragItemsContext>
  )
}

/**
 * Makes an element sortable. Pass `attach` as the `ref` of the element that
 * moves. With `attachHandle` on a part of it, only that part starts a drag,
 * so sortable lists can nest (a row's children in its element).
 */
function useSortableItem({
  id,
  index,
  group = DEFAULT_GROUP,
  disabled = false,
  hasVariableHeight = false,
}: {
  id: string
  index: number
  group?: string
  disabled?: boolean
  /** The list's rows differ in height, such as rows with their children open. */
  hasVariableHeight?: boolean
}) {
  return useDragItem({
    id,
    index,
    group,
    isDisabled: disabled,
    hasVariableHeight,
  })
}

/**
 * How strongly a row is a drop target, or `null` when it isn't one: its own
 * place until the pointer crosses the centre of another row, then the farthest
 * row crossed.
 *
 * The library's default takes any row the pointer is inside. With rows of
 * different heights, swapping shifts a tall row so the pointer is still inside
 * it, and the two swap back and forth. After a swap here, the row crossed has
 * moved by the source's height, so the pointer is no longer past its centre.
 */
function getRowCollisionValue({
  pointerY,
  rowCenterY,
  rowIndex,
  sourceIndex,
}: {
  pointerY: number
  rowCenterY: number
  rowIndex: number
  sourceIndex: number
}) {
  if (rowIndex === sourceIndex) return 0
  const hasCrossed =
    rowIndex < sourceIndex ? pointerY <= rowCenterY : pointerY >= rowCenterY
  return hasCrossed ? Math.abs(rowIndex - sourceIndex) : null
}

// MARK: Boards

type BoardPointer = { x: number; y: number }

type BoardDragProviderProps = {
  /** Lock the overlay's movement to one axis. */
  axis?: "x" | "y"
  renderOverlay: (id: string) => React.ReactNode
  onStart: (id: string, point: BoardPointer, element: Element | null) => void
  onMove: (point: BoardPointer) => void
  onEnd: (point: BoardPointer | null) => void
  /** Moves the overlay to where the card now is, before it is removed. */
  onLand: (overlay: Element) => Promise<void>
}

/**
 * Dragging across a board, or a table's columns by their heads. Hit-testing
 * and scrolling belong to the component, independent of sortable transforms,
 * so this only reports the pointer.
 */
function BoardDragProvider({
  children,
  ...props
}: BoardDragProviderProps & { children: React.ReactNode }) {
  const { items, engine } = useDragItems()
  return (
    <DragItemsContext value={items}>
      {children}
      {engine ? (
        <engine.BoardEngine items={items} {...props} />
      ) : (
        // The place of the engine's overlay, so its arrival moves nothing.
        <div data-dnd-overlay="true" />
      )}
    </DragItemsContext>
  )
}

function useBoardDragItem(id: string, disabled: boolean) {
  const { attach, isDragging } = useDragItem({
    id,
    index: 0,
    group: DEFAULT_GROUP,
    isDisabled: disabled,
    hasVariableHeight: false,
  })
  return { ref: attach, isDragging }
}

export {
  BoardDragProvider,
  DEFAULT_GROUP,
  DragItemsContext,
  getRowCollisionValue,
  SortableProvider,
  useBoardDragItem,
  useSortableItem,
  type BoardDragProviderProps,
  type BoardPointer,
  type DragItem,
  type DragItemOptions,
  type DragItems,
  type DragItemsListener,
  type SortableProviderProps,
}
