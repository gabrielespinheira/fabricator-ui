"use client"

import * as React from "react"

import {
  getBlockDropIndices,
  getBlockGroup,
} from "@/registry/bases/__base__/lib/editor-blocks"
import type { EditorDocument } from "@/registry/bases/__base__/lib/editor-model"

// Dragging a block by its handle. The blocks belong to one contenteditable
// root that React draws, so nothing is wrapped or moved while dragging: a
// copy follows the pointer, a line marks the landing place, and the document
// changes once, on drop.

/** Boxes drawn around a block's text, which move and measure as the block. */
const FRAME_SELECTOR = [
  "[data-slot=editor-code-block]",
  "[data-slot=markdown-callout]",
  "[data-slot=markdown-quote]",
  "[data-slot=editor-table]",
].join(",")

/** Travel before a press on the handle is a drag, so a click opens its menu. */
const DRAG_THRESHOLD = 4
/** How near a scroller's edge the pointer scrolls it, and its top speed. */
const SCROLL_EDGE = 56
const SCROLL_STEP = 14

function getBlockNode(content: Element, id: string) {
  return content.querySelector<HTMLElement>(
    `[data-block-id="${CSS.escape(id)}"]`
  )
}

function getBlockFrame(content: Element, id: string): HTMLElement | null {
  const node = getBlockNode(content, id)
  const frame = node?.closest<HTMLElement>(FRAME_SELECTOR)
  return frame && content.contains(frame) ? frame : node
}

/**
 * A box in the coordinates of an absolutely positioned child of `parent`,
 * also when an ancestor scales it.
 */
function getLocalRect(parent: HTMLElement, rect: DOMRect) {
  const box = parent.getBoundingClientRect()
  const scale = parent.offsetWidth > 0 ? box.width / parent.offsetWidth : 1
  return {
    left:
      (rect.left - box.left) / scale - parent.clientLeft + parent.scrollLeft,
    top: (rect.top - box.top) / scale - parent.clientTop + parent.scrollTop,
    width: rect.width / scale,
    height: rect.height / scale,
  }
}

type DropSlot = { index: number; y: number }

/** Where each landing place's line goes, on screen: midway between blocks. */
function getDropSlots(
  content: Element,
  document: EditorDocument,
  id: string
): DropSlot[] {
  return getBlockDropIndices(document, id).flatMap((index) => {
    const next = document.blocks[index]
    const previous = document.blocks[index - 1]
    const top = next && getBlockFrame(content, next.id)?.getBoundingClientRect()
    const bottom =
      previous && getBlockFrame(content, previous.id)?.getBoundingClientRect()
    if (top && bottom) return [{ index, y: (bottom.bottom + top.top) / 2 }]
    if (top) return [{ index, y: top.top }]
    return bottom ? [{ index, y: bottom.bottom }] : []
  })
}

function getScrollParent(element: Element): HTMLElement | null {
  const view = element.ownerDocument.defaultView ?? window
  let node: HTMLElement | null = element instanceof HTMLElement ? element : null
  while (node) {
    const { overflowY } = view.getComputedStyle(node)
    const canScroll = overflowY === "auto" || overflowY === "scroll"
    if (canScroll && node.scrollHeight > node.clientHeight) return node
    node = node.parentElement
  }
  const page = element.ownerDocument.scrollingElement
  return page instanceof HTMLElement ? page : null
}

/** How far to scroll this frame for a pointer near an edge. */
function getScrollStep(scroller: HTMLElement, y: number) {
  const isPage = scroller === scroller.ownerDocument.scrollingElement
  const box = scroller.getBoundingClientRect()
  const top = isPage ? 0 : box.top
  const bottom = isPage ? scroller.clientHeight : box.bottom
  const near = (distance: number) =>
    Math.min(1, Math.max(0, 1 - distance / SCROLL_EDGE)) * SCROLL_STEP
  return near(bottom - y) - near(y - top)
}

type EditorBlockDrag = {
  id: string
  /** The index to insert before, or null while it would stay in place. */
  index: number | null
}

type EditorBlockDragOptions = {
  contentRef: React.RefObject<HTMLElement | null>
  /** The copy that follows the pointer, filled while dragging. */
  ghostRef: React.RefObject<HTMLElement | null>
  lineRef: React.RefObject<HTMLElement | null>
  getDocument: () => EditorDocument
  onDrop: (id: string, index: number) => void
}

function useEditorBlockDrag(options: EditorBlockDragOptions) {
  const optionsRef = React.useRef(options)
  React.useEffect(() => {
    optionsRef.current = options
  })
  const [draggedId, setDraggedId] = React.useState<string | null>(null)
  const stopRef = React.useRef<(() => void) | null>(null)
  // Leaving the page mid-drag takes the listeners with it.
  React.useEffect(() => () => stopRef.current?.(), [])

  const start = React.useCallback((event: React.PointerEvent, id: string) => {
    if (event.button !== 0 || !event.isPrimary) return
    // Keeps focus and the text selection in the document.
    event.preventDefault()
    const { contentRef, ghostRef, lineRef, getDocument } = optionsRef.current
    const content = contentRef.current
    if (!content) return
    const view = content.ownerDocument.defaultView ?? window
    const { pointerId } = event
    const origin = { x: event.clientX, y: event.clientY }
    const point = { ...origin }
    const drag: EditorBlockDrag = { id, index: null }
    let grab: { x: number; y: number } | null = null
    let faded: HTMLElement[] = []
    let frame = 0

    const place = () => {
      const ghost = ghostRef.current
      const line = lineRef.current
      const document = getDocument()
      const group = getBlockGroup(document, id)
      const parent = line?.offsetParent
      if (!grab || !ghost || !line || !group) return
      if (!(parent instanceof HTMLElement)) return
      const at = getLocalRect(
        parent,
        new DOMRect(point.x - grab.x, point.y - grab.y, 0, 0)
      )
      ghost.style.translate = `${at.left}px ${at.top}px`
      const slots = getDropSlots(content, document, id)
      const nearest = slots.reduce<DropSlot | null>(
        (best, slot) =>
          !best || Math.abs(slot.y - point.y) < Math.abs(best.y - point.y)
            ? slot
            : best,
        null
      )
      const stays =
        !nearest || nearest.index === group.start || nearest.index === group.end
      drag.index = stays ? null : nearest.index
      line.toggleAttribute("data-active", !stays)
      if (!nearest) return
      const style = view.getComputedStyle(content)
      const box = content.getBoundingClientRect()
      const lineRect = getLocalRect(
        parent,
        new DOMRect(box.left, nearest.y, box.width, 0)
      )
      const left = Number.parseFloat(style.paddingLeft)
      const right = Number.parseFloat(style.paddingRight)
      line.style.translate = `${lineRect.left + left}px ${lineRect.top}px`
      line.style.width = `${lineRect.width - left - right}px`
    }

    const lift = () => {
      const ghost = ghostRef.current
      const group = getBlockGroup(getDocument(), id)
      const first = getBlockFrame(content, id)
      const parent = lineRef.current?.offsetParent
      if (!ghost || !group || !first || !(parent instanceof HTMLElement)) return
      const box = first.getBoundingClientRect()
      grab = { x: origin.x - box.left, y: origin.y - box.top }
      faded = getDocument()
        .blocks.slice(group.start, group.end)
        .flatMap((block) => getBlockFrame(content, block.id) ?? [])
      // The first few lines say what is moving; a long group would hide
      // where it's going.
      ghost.replaceChildren(
        ...faded.slice(0, 4).map((element) => {
          const copy = element.cloneNode(true)
          if (copy instanceof HTMLElement) copy.removeAttribute("data-block-id")
          return copy
        })
      )
      ghost.style.width = `${getLocalRect(parent, box).width}px`
      for (const element of faded) element.dataset.dragging = ""
      setDraggedId(id)
      const scroller = getScrollParent(content)
      const tick = () => {
        const step = scroller ? getScrollStep(scroller, point.y) : 0
        if (step !== 0) scroller?.scrollBy({ top: step, behavior: "instant" })
        place()
        frame = view.requestAnimationFrame(tick)
      }
      tick()
    }

    const stop = () => {
      view.cancelAnimationFrame(frame)
      view.removeEventListener("pointermove", onMove)
      view.removeEventListener("pointerup", onUp)
      view.removeEventListener("pointercancel", stop)
      view.removeEventListener("keydown", onKeyDown, { capture: true })
      for (const element of faded) delete element.dataset.dragging
      ghostRef.current?.replaceChildren()
      lineRef.current?.removeAttribute("data-active")
      stopRef.current = null
      setDraggedId(null)
    }
    const onMove = (move: PointerEvent) => {
      if (move.pointerId !== pointerId) return
      point.x = move.clientX
      point.y = move.clientY
      const travel = Math.hypot(point.x - origin.x, point.y - origin.y)
      if (!grab && travel > DRAG_THRESHOLD) lift()
    }
    const onUp = (up: PointerEvent) => {
      if (up.pointerId !== pointerId) return
      const hasDragged = grab !== null
      place()
      const { index } = drag
      stop()
      if (!hasDragged) return
      // The click that ends a drag isn't a press on the handle.
      const swallow = (click: Event) => {
        click.preventDefault()
        click.stopPropagation()
      }
      view.addEventListener("click", swallow, { capture: true, once: true })
      view.setTimeout(
        () => view.removeEventListener("click", swallow, { capture: true }),
        0
      )
      if (index !== null) optionsRef.current.onDrop(id, index)
    }
    const onKeyDown = (key: KeyboardEvent) => {
      if (key.key !== "Escape") return
      key.preventDefault()
      key.stopImmediatePropagation()
      stop()
    }
    stopRef.current?.()
    stopRef.current = stop
    view.addEventListener("pointermove", onMove)
    view.addEventListener("pointerup", onUp)
    view.addEventListener("pointercancel", stop)
    view.addEventListener("keydown", onKeyDown, { capture: true })
  }, [])

  return { draggedId, start }
}

export { getBlockFrame, getBlockNode, getLocalRect, useEditorBlockDrag }
export type { EditorBlockDragOptions }
