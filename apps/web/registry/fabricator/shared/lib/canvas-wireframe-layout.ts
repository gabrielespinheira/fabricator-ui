// Where a screen's elements are once they're drawn, and what a point on the
// screen means: which element, which way out, or where something let go of
// lands. Each platform measures; what the measures mean is the same on both.

import { type CanvasPosition, type CanvasRect } from "./canvas-model"
import {
  type ElementKinds,
  getElementLinks,
  type WireframeScreen,
} from "./canvas-wireframe-model"
import {
  type CanvasElement,
  type ElementBox,
  type ElementDrop,
  findElement,
  getElementDrop,
} from "./canvas-wireframe-tree"

type ScreenLayout = {
  /** Every element, each before what's in it, in the node's own pixels. */
  boxes: readonly ElementBox[]
  /** The part of the device that shows them. */
  root: CanvasRect
  /** Whether there's more past the top and the bottom. */
  hasAbove: boolean
  hasBelow: boolean
}

const isIn = ({ x, y }: CanvasPosition, rect: CanvasRect) =>
  x >= rect.x &&
  x <= rect.x + rect.width &&
  y >= rect.y &&
  y <= rect.y + rect.height

const NOWHERE: CanvasRect = { x: 0, y: 0, width: 0, height: 0 }

/** Thin things, such as a separator, still take a press. */
const LEAST_PRESS = 14

function getPressRect(rect: CanvasRect): CanvasRect {
  const height = Math.max(LEAST_PRESS, rect.height)
  const width = Math.max(LEAST_PRESS, rect.width)
  return {
    x: rect.x - (width - rect.width) / 2,
    y: rect.y - (height - rect.height) / 2,
    width,
    height,
  }
}

/** The elements as boxes; `getRect` measures one, null when it isn't drawn. */
function getElementBoxes(
  elements: readonly CanvasElement[],
  kinds: ElementKinds,
  getRect: (id: string) => CanvasRect | null,
  parentId: string | null = null
): ElementBox[] {
  return elements.flatMap((element) => {
    const definition = kinds.get(element.type)
    const rect = getRect(element.id)
    return [
      {
        id: element.id,
        parentId,
        rect: rect ? getPressRect(rect) : NOWHERE,
        direction: definition?.accepts
          ? (definition.direction ?? "column")
          : null,
        isPinned: definition?.pinned !== undefined,
      },
      ...getElementBoxes(element.children ?? [], kinds, getRect, element.id),
    ]
  })
}

const isNear = (a: number, b: number) => Math.abs(a - b) < 0.5
const isSameRect = (a: CanvasRect, b: CanvasRect) =>
  isNear(a.x, b.x) &&
  isNear(a.y, b.y) &&
  isNear(a.width, b.width) &&
  isNear(a.height, b.height)

function isSameLayout(a: ScreenLayout | null, b: ScreenLayout) {
  return (
    a !== null &&
    a.hasAbove === b.hasAbove &&
    a.hasBelow === b.hasBelow &&
    isSameRect(a.root, b.root) &&
    a.boxes.length === b.boxes.length &&
    a.boxes.every((box, index) => {
      const other = b.boxes[index]
      return (
        other !== undefined &&
        box.id === other.id &&
        box.parentId === other.parentId &&
        box.direction === other.direction &&
        isSameRect(box.rect, other.rect)
      )
    })
  )
}

/** What a point on a screen is asked of. */
type ScreenView = {
  layout: ScreenLayout | null
  elements: readonly CanvasElement[]
  kinds: ElementKinds
}

/** The innermost element at a point of the screen. */
function getElementAt({ layout }: ScreenView, point: CanvasPosition) {
  if (!layout || !isIn(point, layout.root)) return null
  return layout.boxes.findLast(({ rect }) => isIn(point, rect))?.id ?? null
}

/** Where an element let go of at a point lands: a bar has one place. */
function getScreenDrop(
  { layout, elements, kinds }: ScreenView,
  point: CanvasPosition,
  { type, id: movingId }: { type: string | null; id?: string }
): ElementDrop {
  const root = layout?.root ?? NOWHERE
  const pinned = type === null ? undefined : kinds.get(type)?.pinned
  if (pinned) {
    const others = elements.filter(({ id }) => id !== movingId)
    const isTop = pinned === "top"
    return {
      parentId: null,
      index: isTop ? 0 : others.length,
      line: {
        x: root.x,
        y: isTop ? root.y + 2 : root.y + root.height - 2,
        width: root.width,
        height: 0,
      },
    }
  }
  return getElementDrop(layout?.boxes ?? [], root, point, {
    movingId,
    canHold: (parentId) => {
      const holder = findElement(elements, parentId)?.element
      const accepts = holder && kinds.get(holder.type)?.accepts
      return (
        accepts === true || Boolean(type !== null && accepts?.includes(type))
      )
    },
  })
}

/** The way out of what's at a point: the first of the innermost with one. */
function getScreenPortAt(
  { layout, elements, kinds }: ScreenView,
  point: CanvasPosition
): string | null {
  const getLinks = (id: string) => {
    const element = findElement(elements, id)?.element
    return element ? getElementLinks(kinds, element) : []
  }
  const box = layout?.boxes.findLast(
    ({ id, rect }) => isIn(point, rect) && getLinks(id).length > 0
  )
  return (box && getLinks(box.id)[0]?.id) ?? null
}

function isSameDrop(
  a: { nodeId: string; drop: ElementDrop } | null,
  b: { nodeId: string; drop: ElementDrop } | null
) {
  return (
    a?.nodeId === b?.nodeId &&
    a?.drop.parentId === b?.drop.parentId &&
    a?.drop.index === b?.drop.index &&
    a?.drop.line.y === b?.drop.line.y
  )
}

/** Where a prototype starts: a screen that's selected, or the first across. */
function getStartScreen(
  screens: readonly WireframeScreen[],
  selected: readonly string[]
) {
  return (
    screens.find(({ id }) => selected.includes(id)) ??
    [...screens].sort(
      (a, b) => a.position.x - b.position.x || a.position.y - b.position.y
    )[0]
  )?.id
}

export {
  getElementAt,
  getElementBoxes,
  getScreenDrop,
  getScreenPortAt,
  getStartScreen,
  isSameDrop,
  isSameLayout,
  type ScreenLayout,
  type ScreenView,
}
