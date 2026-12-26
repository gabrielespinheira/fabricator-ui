// Glides the items of a list to their new places, from where they were drawn.
import { getScale, getView } from "@/registry/bases/__base__/lib/composite-dom"
import type { Point } from "@/registry/bases/__base__/lib/composite-model"
import {
  type Follow,
  getSize,
  holdSpace,
  type Size,
} from "@/registry/bases/__base__/lib/composite-motion-change"
import {
  getCalmSpring,
  getSpring,
  glide,
  stopGlide,
} from "@/registry/bases/__base__/lib/composite-spring"
import type { SpringConfig } from "@/registry/bases/__base__/lib/spring-model"

type Place = Point & { isSeen: boolean }
type Places = ReadonlyMap<HTMLElement, Place>

/** Where items are in the list's own layout, so one that scrolls meanwhile moves nothing. */
function getPlaces(
  list: HTMLElement,
  items: Iterable<HTMLElement>,
  view: ReturnType<typeof getView>
): Places {
  const scale = getScale(list)
  const { left, top } = list.getBoundingClientRect()
  const { scrollLeft, scrollTop } = list
  const places = new Map<HTMLElement, Place>()
  for (const item of items) {
    const box = item.getBoundingClientRect()
    places.set(item, {
      x: (box.left - left) / scale.x + scrollLeft,
      y: (box.top - top) / scale.y + scrollTop,
      isSeen:
        box.bottom > view.top &&
        box.right > view.left &&
        box.top < view.bottom &&
        box.left < view.right,
    })
  }
  return places
}

/** Stops the items that are still on their way. Returns how fast they went. */
function stopItems(items: Iterable<HTMLElement>) {
  const speeds = new Map<HTMLElement, Point>()
  for (const item of items) {
    const last = stopGlide(item)
    if (last) speeds.set(item, last.velocity)
  }
  return speeds
}

/** Sends each item from where it was to where it is, at the speed it had. */
function glideItems(
  before: Places,
  after: Places,
  speeds: ReadonlyMap<HTMLElement, Point>,
  spring: SpringConfig | null
) {
  for (const [item, to] of after) {
    const from = before.get(item)
    // A long list moves by the hundred, mostly out of sight.
    if (!from || !(from.isSeen || to.isSeen)) continue
    const offset = { x: from.x - to.x, y: from.y - to.y }
    if (Math.abs(offset.x) < 1 && Math.abs(offset.y) < 1) continue
    glide(item, { from: offset, velocity: speeds.get(item), spring })
  }
}

/** Makes a change to a list, and glides what it moved from where that was drawn. */
export function rearrange(
  list: HTMLElement,
  items: readonly HTMLElement[],
  change: () => void
) {
  const spring = getSpring(list, "fade")
  if (!spring) return change()
  const view = getView(list)
  const before = getPlaces(list, items, view)
  change()
  // One that was still on its way turns towards its new place.
  const speeds = stopItems(items)
  glideItems(before, getPlaces(list, items, view), speeds, spring)
}

function isColumn(list: HTMLElement) {
  const { display, flexDirection, gridTemplateColumns } = getComputedStyle(list)
  return display === "flex"
    ? flexDirection.startsWith("column")
    : !gridTemplateColumns.includes(" ")
}

type Spot = Size & { left: number; top: number }

/** Keeps an item where it is without a place in the layout, or gives it one again. */
function setApart({ style }: HTMLElement, spot?: Spot) {
  style.display = ""
  style.position = spot ? "absolute" : ""
  style.margin = spot ? "0px" : ""
  style.left = spot ? spot.left + "px" : ""
  style.top = spot ? spot.top + "px" : ""
  style.width = spot ? spot.width + "px" : ""
  style.height = spot ? spot.height + "px" : ""
}

/** New items in a column come from where it opens, each pushed on by those above it. */
function addOrigins(before: Places, after: Places): Places {
  const origins = new Map(before)
  let shift = 0
  let start: number | undefined
  for (const [item, place] of after) {
    const last = before.get(item)
    if (last) {
      shift = last.y - place.y
      start = undefined
    } else {
      start ??= place.y + shift
      origins.set(item, { ...place, y: start })
    }
  }
  return origins
}

/**
 * What the app drops leaves from where it is, while the others glide over it to
 * their new places, and the list to its new size.
 */
export function followList(
  list: HTMLElement,
  getItems: () => HTMLElement[],
  {
    isDropped = [],
    isOpening = false,
  }: { isDropped?: readonly boolean[]; isOpening?: boolean } = {}
): Follow | undefined {
  const spring = getCalmSpring(list)
  if (!spring) return
  const view = getView(list)
  const items = getItems()
  const before = getPlaces(list, items, view)
  const space = holdSpace(list)
  const spots = new Map<HTMLElement, Spot>()
  const unseen: HTMLElement[] = []
  items.forEach((item, index) => {
    if (!isDropped[index] || item.style.position) return
    const size = before.get(item)?.isSeen && getSize(item)
    if (!size) unseen.push(item)
    // In whole pixels, but without what glides or turns it.
    else
      spots.set(item, { left: item.offsetLeft, top: item.offsetTop, ...size })
  })
  let staying: HTMLElement[] = []
  let speeds: ReturnType<typeof stopItems>
  let isSeen = false
  return {
    prepare() {
      staying = getItems().filter((item) => !item.inert)
      for (const [item, spot] of spots) setApart(item, spot)
      // Nobody would see these leave, and a long list may drop hundreds.
      for (const item of unseen) item.style.display = "none"
      // One that turns back has its place again.
      for (const item of staying)
        if (item.style.position || item.style.display) setApart(item)
      speeds = stopItems(staying)
      space.stop()
    },
    read() {
      space.read()
      const isStaying = new Set(staying)
      const isNew = (item: HTMLElement) => !before.has(item)
      const changed = [
        ...[...before].flatMap(([item, place]) =>
          isStaying.has(item) ? [] : [place]
        ),
        ...getPlaces(list, staying.filter(isNew), view).values(),
      ]
      // What comes or goes out of sight moves nothing: the browser holds the
      // rest of the page still.
      isSeen = changed.length === 0 || changed.some((place) => place.isSeen)
      const now = getPlaces(list, spots.keys(), view)
      for (const [item, spot] of spots) {
        const [from, to] = [before.get(item), now.get(item)]
        if (!from || !to) continue
        // The part of a pixel it lost.
        spot.left += from.x - to.x
        spot.top += from.y - to.y
      }
    },
    resize() {
      for (const [item, spot] of spots) setApart(item, spot)
      if (isSeen) space.glide()
    },
    locate() {
      if (!isSeen) return () => {}
      const after = getPlaces(list, staying, view)
      const origins =
        isOpening && isColumn(list) ? addOrigins(before, after) : before
      return () => glideItems(origins, after, speeds, spring)
    },
  }
}
