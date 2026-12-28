"use client"

import * as React from "react"

import { getAccordionItemShape } from "@/registry/bases/__base__/lib/accordion-model"

const ITEM = ':scope > [data-slot="accordion-item"]'
// Every primitive marks an open item its own way.
const OPEN = '[data-open], [data-state="open"], [data-expanded]'
const OPEN_ATTRIBUTES = ["data-open", "data-state", "data-expanded"]
const TOGGLED_ITEM = '[data-slot="accordion-item"]'

// Marks each item with where it sits: `data-gap` above an open item and the
// one after it, `data-joined-top` and `data-joined-bottom` on the corners
// closed neighbours share. Attributes rather than `:has()` selectors, which
// cost the whole page a style pass on every click. Returns the items whose
// shape changed.
function applyAccordionShape(root: HTMLElement) {
  const items = Array.from(root.querySelectorAll<HTMLElement>(ITEM))
  const keys = items.map((_, index) => String(index))
  const open = items.flatMap((item, index) =>
    item.matches(OPEN) ? [String(index)] : []
  )
  return items.filter((item, index) =>
    setShape(item, getAccordionItemShape(keys, open, String(index)))
  )
}

// Writes one item's shape attributes; true when any of them changed.
function setShape(
  item: HTMLElement,
  shape: ReturnType<typeof getAccordionItemShape>
) {
  let isChanged = false
  const set = (name: string, isOn: boolean) => {
    if (item.hasAttribute(name) === isOn) return
    item.toggleAttribute(name, isOn)
    isChanged = true
  }
  set("data-gap", shape.hasGap)
  set("data-joined-top", !shape.isTopRound)
  set("data-joined-bottom", !shape.isBottomRound)
  return isChanged
}

/**
 * A ref callback for the accordion's root. The shape follows every open and
 * close before the frame paints, so the gaps and corners start moving with
 * the panel. The first shape lands at once: items mount round and apart, and
 * would otherwise spring into place on load.
 */
function useAccordionShape<T extends HTMLElement>() {
  return React.useCallback((root: T | null) => {
    if (!root) return
    const placed = applyAccordionShape(root)
    for (const item of placed) item.setAttribute("data-instant", "")
    // Two frames: the first frame's style pass must see the attribute.
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        for (const item of placed) item.removeAttribute("data-instant")
      })
    })
    // An item that opens or closes from now on is marked for good
    // (data-toggled): its content fades on each change, while the content an
    // item mounts open with is simply there.
    const observer = new MutationObserver((records) => {
      for (const record of records) {
        if (record.type !== "attributes") continue
        const item = (record.target as Element).closest(TOGGLED_ITEM)
        if (item?.parentElement === root) item.setAttribute("data-toggled", "")
      }
      applyAccordionShape(root)
    })
    observer.observe(root, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: OPEN_ATTRIBUTES,
    })
    return () => {
      cancelAnimationFrame(frame)
      for (const item of placed) item.removeAttribute("data-instant")
      observer.disconnect()
    }
  }, [])
}

export { useAccordionShape }
