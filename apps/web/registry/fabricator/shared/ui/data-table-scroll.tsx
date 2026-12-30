"use client"

// What the Data Table draws over its scrolling rows: the shadows beside
// pinned columns and the scrollbars.
import * as React from "react"

import { toggleData } from "@/registry/bases/__base__/ui/data-table-context"

/** A thumb never gets shorter than this, however long the table. */
const SCROLLBAR_MIN_THUMB = 24
/** How long the thumbs stay after the last scroll, in milliseconds. */
const SCROLLBAR_HOLD = 800

type ScrollAxis = "x" | "y"

/**
 * Sizes and moves one thumb for the viewport's scroll on its axis. The track
 * runs the length of the part that scrolls (`visible`), which the caller
 * knows before the track is shown.
 */
function placeScrollThumb(
  track: HTMLElement | null,
  axis: ScrollAxis,
  visible: number,
  content: number,
  scrolled: number,
  sign: number
) {
  const thumb = track?.firstElementChild
  if (!track || !(thumb instanceof HTMLElement)) return
  const length = visible
  const overflow = content - visible
  if (overflow <= 1 || length <= 0) {
    track.dataset.hidden = ""
    return
  }
  delete track.dataset.hidden
  const size = Math.max(
    SCROLLBAR_MIN_THUMB,
    Math.round((length * visible) / content)
  )
  const offset =
    ((length - size) * Math.min(Math.abs(scrolled), overflow)) / overflow
  if (axis === "y") {
    thumb.style.height = `${size}px`
    thumb.style.transform = `translateY(${offset}px)`
  } else {
    thumb.style.width = `${size}px`
    thumb.style.transform = `translateX(${sign * offset}px)`
  }
}

/**
 * What the table draws over its scrolling rows. Pinned edges: while rows
 * scroll under the pinned columns, the pinned column casts a soft shadow
 * over them (its edge cells draw the line). Scrollbars, for a mouse or trackpad: the vertical
 * one runs from under the header to above the footer and the horizontal one
 * between the pinned columns, so neither crosses what stays in place; they
 * show while the table is lit or scrolling. Touch keeps the system's.
 */
function DataTableScrollLayer({
  viewportRef,
  startWidth,
  endWidth,
}: {
  viewportRef: React.RefObject<HTMLDivElement | null>
  /** Widths pinned to either edge. */
  startWidth: number
  endWidth: number
}) {
  const rootRef = React.useRef<HTMLDivElement>(null)
  const verticalRef = React.useRef<HTMLDivElement>(null)
  const horizontalRef = React.useRef<HTMLDivElement>(null)

  // Direction only changes with the page, so it's read on resize, not on
  // every scroll.
  const rtlRef = React.useRef(false)

  const update = React.useCallback(() => {
    const viewport = viewportRef.current
    const root = rootRef.current
    if (!viewport || !root) return
    // Every read first, then every write, so a scroll lays out at most once.
    const head = viewport.querySelector("thead")?.offsetHeight ?? 0
    const foot = viewport.querySelector("tfoot")?.offsetHeight ?? 0
    const { clientHeight, clientWidth, scrollHeight, scrollWidth } = viewport
    const scrollTop = viewport.scrollTop
    const scrollLeft = viewport.scrollLeft
    const pinned = startWidth + endWidth
    const scrolled = Math.abs(scrollLeft)
    const overflow = scrollWidth - clientWidth
    root.style.setProperty("--data-table-head-height", `${head}px`)
    root.style.setProperty("--data-table-foot-height", `${foot}px`)
    // On the content frame: the pinned edge cells draw their line from it,
    // and the shadows here read it too.
    const frame = root.parentElement
    if (frame) {
      toggleData(frame, "overflowStart", scrolled > 0.5)
      toggleData(frame, "overflowEnd", overflow - scrolled > 0.5)
    }
    placeScrollThumb(
      verticalRef.current,
      "y",
      clientHeight - head - foot,
      scrollHeight - head - foot,
      scrollTop,
      1
    )
    placeScrollThumb(
      horizontalRef.current,
      "x",
      clientWidth - pinned,
      scrollWidth - pinned,
      scrollLeft,
      rtlRef.current ? -1 : 1
    )
  }, [viewportRef, startWidth, endWidth])

  const updateRef = React.useRef(update)
  React.useLayoutEffect(() => {
    updateRef.current = update
  })

  // After the next paint rather than inside the commit, where reading the
  // layout would force it early.
  React.useEffect(() => {
    const frame = requestAnimationFrame(update)
    return () => cancelAnimationFrame(frame)
  }, [update])

  // A layout effect here runs before the content's, so this listener comes
  // before the virtualizer's: it reads the scroll while the layout is still
  // clean, before new rows go in.
  React.useLayoutEffect(() => {
    const viewport = viewportRef.current
    const root = rootRef.current
    if (!viewport || !root) return
    let hold = 0
    const onScroll = () => {
      updateRef.current()
      root.dataset.scrolling = ""
      window.clearTimeout(hold)
      hold = window.setTimeout(() => {
        delete root.dataset.scrolling
      }, SCROLLBAR_HOLD)
    }
    // The viewport's size, and the table's as rows load and columns resize.
    const observer = new ResizeObserver(() => {
      rtlRef.current = getComputedStyle(viewport).direction === "rtl"
      updateRef.current()
    })
    observer.observe(viewport)
    if (viewport.firstElementChild) {
      observer.observe(viewport.firstElementChild)
    }
    // A wheel over a thumb scrolls the table, not the page under it.
    const onWheel = (event: WheelEvent) => {
      event.preventDefault()
      viewport.scrollBy({ left: event.deltaX, top: event.deltaY })
    }
    viewport.addEventListener("scroll", onScroll, { passive: true })
    root.addEventListener("wheel", onWheel, { passive: false })
    return () => {
      observer.disconnect()
      viewport.removeEventListener("scroll", onScroll)
      root.removeEventListener("wheel", onWheel)
      window.clearTimeout(hold)
    }
  }, [viewportRef])

  // Dragging a thumb scrolls by the same share of the content.
  const drag =
    (axis: ScrollAxis) => (event: React.PointerEvent<HTMLDivElement>) => {
      const viewport = viewportRef.current
      const root = rootRef.current
      const thumb = event.currentTarget
      const track = thumb.parentElement
      if (event.button !== 0 || !viewport || !root || !track) return
      event.preventDefault()
      thumb.setPointerCapture(event.pointerId)
      const vertical = axis === "y"
      const from = vertical ? event.clientY : event.clientX
      const start = vertical ? viewport.scrollTop : viewport.scrollLeft
      const room = vertical
        ? track.clientHeight - thumb.offsetHeight
        : track.clientWidth - thumb.offsetWidth
      const overflow = vertical
        ? viewport.scrollHeight - viewport.clientHeight
        : viewport.scrollWidth - viewport.clientWidth
      const ratio = room > 0 ? overflow / room : 0
      root.dataset.dragging = ""
      const move = (moved: PointerEvent) => {
        const delta = (vertical ? moved.clientY : moved.clientX) - from
        if (vertical) viewport.scrollTop = start + delta * ratio
        else viewport.scrollLeft = start + delta * ratio
      }
      const end = () => {
        thumb.removeEventListener("pointermove", move)
        thumb.removeEventListener("pointerup", end)
        thumb.removeEventListener("pointercancel", end)
        delete root.dataset.dragging
      }
      thumb.addEventListener("pointermove", move)
      thumb.addEventListener("pointerup", end)
      thumb.addEventListener("pointercancel", end)
    }

  return (
    <div
      ref={rootRef}
      aria-hidden
      data-slot="data-table-scroll-layer"
      className="pointer-events-none absolute inset-0 z-30"
    >
      <div
        ref={verticalRef}
        data-slot="data-table-scrollbar"
        data-orientation="vertical"
        data-hidden=""
        className="cn-data-table-scrollbar absolute"
      >
        <div
          data-slot="data-table-scrollbar-thumb"
          onPointerDown={drag("y")}
          className="cn-data-table-scrollbar-thumb pointer-events-auto absolute"
        />
      </div>
      <div
        ref={horizontalRef}
        data-slot="data-table-scrollbar"
        data-orientation="horizontal"
        data-hidden=""
        style={{ insetInlineStart: startWidth, insetInlineEnd: endWidth }}
        className="cn-data-table-scrollbar absolute"
      >
        <div
          data-slot="data-table-scrollbar-thumb"
          onPointerDown={drag("x")}
          className="cn-data-table-scrollbar-thumb pointer-events-auto absolute"
        />
      </div>
    </div>
  )
}

export { DataTableScrollLayer }
