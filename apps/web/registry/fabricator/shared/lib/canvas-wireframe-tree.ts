// The tree of elements a wireframe's screen holds, and everything done to it:
// find, add, move, copy and drop. Plain data in, plain data out.

import {
  type CanvasData,
  type CanvasPosition,
  type CanvasRect,
} from "./canvas-model"

type CanvasElement = {
  /** Unique in the document, so a line from it can go anywhere. */
  id: string
  type: string
  /** What the kind's fields hold, where it differs from a new one. */
  data?: CanvasData
  children?: CanvasElement[]
}

/** Among whose children, and which place there, counted without the element itself. */
type ElementPlace = { parentId: string | null; index: number }

type ElementEntry = {
  element: CanvasElement
  parent: CanvasElement | null
  index: number
  siblings: readonly CanvasElement[]
}

/** Short enough to read in a file, and different enough within one. */
function createElementId() {
  return `el-${Math.random().toString(36).slice(2, 10)}`
}

const MOST_LEVELS = 12

/** The elements in a screen's data, whoever wrote it. */
function readElements(value: unknown, level = 0): CanvasElement[] {
  if (!Array.isArray(value) || level > MOST_LEVELS) return []
  return value.flatMap((item: unknown): CanvasElement[] => {
    if (typeof item !== "object" || item === null) return []
    const { id, type, data, children } = item as Record<string, unknown>
    if (typeof id !== "string" || typeof type !== "string") return []
    return [
      {
        id,
        type,
        ...(typeof data === "object" && data !== null && !Array.isArray(data)
          ? { data: data as CanvasData }
          : {}),
        ...(Array.isArray(children)
          ? { children: readElements(children, level + 1) }
          : {}),
      },
    ]
  })
}

function findElement(
  elements: readonly CanvasElement[],
  id: string,
  parent: CanvasElement | null = null
): ElementEntry | null {
  for (const [index, element] of elements.entries()) {
    if (element.id === id) return { element, parent, index, siblings: elements }
    const inside =
      element.children && findElement(element.children, id, element)
    if (inside) return inside
  }
  return null
}

/** Every element, each before what's in it. */
function flattenElements(elements: readonly CanvasElement[]): CanvasElement[] {
  return elements.flatMap((element) => [
    element,
    ...flattenElements(element.children ?? []),
  ])
}

/** From the outermost it sits in to the element itself. */
function getElementPath(
  elements: readonly CanvasElement[],
  id: string
): string[] {
  for (const element of elements) {
    if (element.id === id) return [id]
    const inside = getElementPath(element.children ?? [], id)
    if (inside.length > 0) return [element.id, ...inside]
  }
  return []
}

/** The list with one parent's children changed; `null` is the list itself. */
function changeChildren(
  elements: readonly CanvasElement[],
  parentId: string | null,
  change: (children: readonly CanvasElement[]) => CanvasElement[]
): CanvasElement[] {
  if (parentId === null) return change(elements)
  return elements.map((element) =>
    element.id === parentId
      ? { ...element, children: change(element.children ?? []) }
      : element.children
        ? {
            ...element,
            children: changeChildren(element.children, parentId, change),
          }
        : element
  )
}

function changeElement(
  elements: readonly CanvasElement[],
  id: string,
  change: (element: CanvasElement) => CanvasElement
): CanvasElement[] {
  return elements.map((element) =>
    element.id === id
      ? change(element)
      : element.children
        ? { ...element, children: changeElement(element.children, id, change) }
        : element
  )
}

function removeElement(
  elements: readonly CanvasElement[],
  id: string
): CanvasElement[] {
  return elements.flatMap((element) =>
    element.id === id
      ? []
      : [
          element.children
            ? { ...element, children: removeElement(element.children, id) }
            : element,
        ]
  )
}

function insertElement(
  elements: readonly CanvasElement[],
  element: CanvasElement,
  { parentId, index }: ElementPlace
): CanvasElement[] {
  return changeChildren(elements, parentId, (children) => [
    ...children.slice(0, index),
    element,
    ...children.slice(index),
  ])
}

/** A copy with ids of its own, inside too. An empty id keeps the one it has. */
function copyElement(
  element: CanvasElement,
  createId: () => string
): CanvasElement {
  return {
    ...element,
    id: createId() || element.id,
    ...(element.children
      ? {
          children: element.children.map((child) =>
            copyElement(child, createId)
          ),
        }
      : {}),
  }
}

/** Moves one, unless that puts it inside itself. */
function placeElement(
  elements: readonly CanvasElement[],
  id: string,
  place: ElementPlace
): CanvasElement[] | null {
  const found = findElement(elements, id)
  if (!found) return null
  if (
    place.parentId !== null &&
    getElementPath(elements, place.parentId).includes(id)
  )
    return null
  const isSamePlace =
    (found.parent?.id ?? null) === place.parentId && found.index === place.index
  if (isSamePlace) return null
  return insertElement(removeElement(elements, id), found.element, place)
}

// MARK: Dropping

/** Where an element is on its screen, as the platform measured it. */
type ElementBox = {
  id: string
  parentId: string | null
  rect: CanvasRect
  /** How it lays out what's in it; null when it holds nothing. */
  direction: "row" | "column" | null
  /** Always at the top or the bottom, so nothing lands beside it. */
  isPinned?: boolean
}

type ElementDrop = ElementPlace & {
  /** The line that shows it, from one end to the other. */
  line: CanvasRect
}

const isInside = ({ x, y }: CanvasPosition, rect: CanvasRect, inset = 0) =>
  x >= rect.x + inset &&
  x <= rect.x + rect.width - inset &&
  y >= rect.y + inset &&
  y <= rect.y + rect.height - inset

/**
 * Where something let go of at a point lands: in the innermost box that takes
 * it, between the two it's nearest to. `movingId` is the one being moved,
 * which can't go inside itself.
 */
function getElementDrop(
  boxes: readonly ElementBox[],
  root: CanvasRect,
  point: CanvasPosition,
  {
    movingId,
    canHold = () => true,
  }: { movingId?: string; canHold?: (parentId: string) => boolean } = {}
): ElementDrop {
  const byId = new Map(boxes.map((box) => [box.id, box]))
  const isMoving = (box: ElementBox): boolean => {
    if (movingId === undefined) return false
    if (box.id === movingId) return true
    const parent = box.parentId === null ? undefined : byId.get(box.parentId)
    return parent ? isMoving(parent) : false
  }
  // Boxes come each before what's in it, so the last that fits is innermost.
  // Its rim still belongs to what it's in, or nothing could go beside it.
  const parent = boxes.findLast(
    (box) =>
      box.direction !== null &&
      !isMoving(box) &&
      canHold(box.id) &&
      isInside(
        point,
        box.rect,
        Math.min(8, box.rect.width / 4, box.rect.height / 4)
      )
  )
  const parentId = parent?.id ?? null
  const isRow = parent?.direction === "row"
  const all = boxes.filter((box) => box.parentId === parentId)
  const siblings = all.filter((box) => box.id !== movingId)
  const free = siblings.filter((box) => !box.isPinned)
  const area = parent?.rect ?? root
  const at = isRow ? point.x : point.y
  const getMiddle = ({ rect }: ElementBox) =>
    isRow ? rect.x + rect.width / 2 : rect.y + rect.height / 2
  const next = free.find((box) => at < getMiddle(box))
  const before = next ? free[free.indexOf(next) - 1] : free.at(-1)
  const index = next
    ? siblings.indexOf(next)
    : before
      ? siblings.indexOf(before) + 1
      : siblings.filter((box) => box.isPinned && box.rect.y <= point.y).length
  // Halfway between the two, or just past the only one there is.
  const start =
    before &&
    (isRow
      ? before.rect.x + before.rect.width
      : before.rect.y + before.rect.height)
  const end = next && (isRow ? next.rect.x : next.rect.y)
  const edge = isRow ? area.x : area.y
  const line =
    start !== undefined && end !== undefined
      ? (start + end) / 2
      : start !== undefined
        ? start + 4
        : end !== undefined
          ? end - 4
          : edge + (isRow ? area.width : area.height) / 2
  const across = free[0] ?? null
  return {
    parentId,
    index,
    line: isRow
      ? {
          x: line,
          y: across?.rect.y ?? area.y,
          width: 0,
          height: across?.rect.height ?? area.height,
        }
      : {
          x: across?.rect.x ?? area.x,
          y: line,
          width: across?.rect.width ?? area.width,
          height: 0,
        },
  }
}

/**
 * Which element a press picks: the outermost at first, then one level further
 * in each time, or one beside what's picked already.
 */
function getPressedElement(
  elements: readonly CanvasElement[],
  id: string,
  selectedId: string | null
): string {
  const path = getElementPath(elements, id)
  const selected = selectedId ? getElementPath(elements, selectedId) : []
  let shared = 0
  while (shared < path.length && path[shared] === selected[shared]) shared += 1
  return path[Math.min(shared, path.length - 1)] ?? id
}

export {
  changeElement,
  copyElement,
  createElementId,
  findElement,
  flattenElements,
  getElementDrop,
  getElementPath,
  getPressedElement,
  insertElement,
  placeElement,
  readElements,
  removeElement,
  type CanvasElement,
  type ElementBox,
  type ElementDrop,
  type ElementPlace,
}
