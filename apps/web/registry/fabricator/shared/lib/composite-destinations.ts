// Where a dragged item can go. Every Drop registers here, and every way to
// drag (a pointer, the keyboard, Sort) finds its target here, so nothing
// renders to learn what is under the pointer.
import {
  getName,
  isBefore,
  isRtl,
  isVisible,
} from "@/registry/bases/__base__/lib/composite-dom"
import {
  type Axis,
  type DropPosition,
  getDropPosition,
  type Point,
} from "@/registry/bases/__base__/lib/composite-model"
import { createTrackedStore } from "@/registry/bases/__base__/lib/tracked-store"

export type DragItem = { id: string; type?: string; label: string }

export type DropHover = {
  item: DragItem
  position: DropPosition
  /** From the target's edge to the middle of the gap beside it. */
  offset: number
}

export type Destination = {
  axis: Axis
  hasLine: boolean
  nest: boolean
  getLabel: () => string | undefined
  accepts: (item: DragItem) => boolean
  hover: (over?: DropHover) => void
  /** Takes the item, and says whether it was accepted. */
  receive: (over: DropHover) => boolean
}

export const destinations = new Map<Element, Destination>()

/** The item being dragged anywhere on the page. */
export const activeItem = createTrackedStore<DragItem | null>(null)

// A line between two rows sits in the gap, not on either row's edge.
function getGapOffset(element: Element, position: DropPosition, axis: Axis) {
  const sibling =
    position === "before"
      ? element.previousElementSibling
      : position === "after"
        ? element.nextElementSibling
        : null
  if (!sibling) return 0
  const own = element.getBoundingClientRect()
  const other = sibling.getBoundingClientRect()
  const gap =
    axis === "y"
      ? position === "before"
        ? own.top - other.bottom
        : other.top - own.bottom
      : // Either side, so a row that runs right to left measures the same.
        Math.max(other.left - own.right, own.left - other.right)
  return gap > 0 && gap < 64 ? gap / 2 : 0
}

type Match = { element: Element; target: Destination; position: DropPosition }

function getHover({ element, target, position }: Match, item: DragItem) {
  return {
    item,
    position,
    offset: getGapOffset(element, position, target.axis),
  }
}

/** The nearest target around an element. What covers a target takes its drops. */
function findTarget(under: Element | undefined, source: Element) {
  for (
    let element: Element | null | undefined = under;
    // An item has nothing to do in a place it already sits in.
    element && !element.contains(source);
    element = element.parentElement
  ) {
    const target = destinations.get(element)
    if (target) return { element, target }
  }
}

function getPosition(
  { element, target: { axis, hasLine, nest } }: Omit<Match, "position">,
  point: Point
) {
  if (!hasLine) return "inside"
  const { left, top, width, height } = element.getBoundingClientRect()
  return axis === "x"
    ? getDropPosition(point.x - left, width, isRtl(element), nest)
    : getDropPosition(point.y - top, height, false, nest)
}

/** Follows one drag across the page's targets. */
export function createTracking() {
  let current: Match | undefined

  function leave() {
    current?.target.hover()
    current = undefined
  }

  return {
    /** Lights the target under the pointer. Returns the element on top there. */
    track(point: Point, source: Element, item: DragItem) {
      const under = source.ownerDocument
        .elementsFromPoint(point.x, point.y)
        .find((element) => !source.contains(element))
      const found = findTarget(under, source)
      const next = found && { ...found, position: getPosition(found, point) }
      const isSame = next?.target === current?.target
      if (!isSame) leave()
      if (next && !(isSame && next.position === current?.position))
        next.target.hover(getHover(next, item))
      current = next
      return under
    },
    leave,
    /** Whether a target is under the pointer, one that accepts the item or not. */
    isOver: () => current !== undefined,
    /** Hands the item to the target it is over. */
    drop(item: DragItem) {
      const match = current
      current = undefined
      return match ? match.target.receive(getHover(match, item)) : false
    },
  }
}

/** Every place that accepts the item now, in reading order, for the keyboard. */
export function getSlots(source: Element, item: DragItem) {
  return [...destinations]
    .filter(
      ([element, target]) =>
        element.isConnected &&
        !element.contains(source) &&
        isVisible(element) &&
        target.accepts(item)
    )
    .sort(([a], [b]) => (isBefore(a, b) ? -1 : 1))
    .flatMap(([element, target]) => {
      const positions: DropPosition[] = !target.hasLine
        ? ["inside"]
        : target.nest
          ? ["before", "inside", "after"]
          : ["before", "after"]
      return positions.map((position) => {
        const slot = { element, target, position }
        return {
          ...slot,
          label: target.getLabel() ?? getName(element),
          show() {
            target.hover(getHover(slot, item))
            element.scrollIntoView({ block: "nearest", inline: "nearest" })
          },
          receive: () => target.receive(getHover(slot, item)),
        }
      })
    })
}
export type Slot = ReturnType<typeof getSlots>[number]

export function isSameSlot(a: Slot, b: Slot) {
  return a.element === b.element && a.position === b.position
}
