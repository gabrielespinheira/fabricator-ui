"use client"

// Makes a sideways scroller a named, focusable region while its content
// overflows (scroll-region-model). Its focus ring waits for keyboard
// navigation: style it `focus-visible:not-data-pointer-focus:ring-1`.
import * as React from "react"

import { usePointerFocus } from "@/registry/bases/__base__/hooks/use-pointer-focus"
import {
  getScrollRegionProps,
  isSameScrollRegion,
  type ScrollRegionProps,
} from "@/registry/bases/__base__/lib/scroll-region-model"

const GRID = '[role="grid"], [role="treegrid"]'
const LABELLED = "table, [role='grid'], [role='treegrid'], [role='table']"

function readScrollRegion(container: HTMLElement): ScrollRegionProps {
  const content = container.querySelector(LABELLED)
  const caption = container.querySelector("caption, figcaption")
  return getScrollRegionProps({
    isOverflowing: container.scrollWidth > container.clientWidth,
    isGrid: container.querySelector(GRID) !== null,
    captionId: caption?.id || undefined,
    labelledBy: content?.getAttribute("aria-labelledby") ?? undefined,
    label: content?.getAttribute("aria-label") ?? undefined,
  })
}

function useScrollRegion<T extends HTMLElement>() {
  usePointerFocus()
  const [props, setProps] = React.useState<ScrollRegionProps>({})
  const ref = React.useCallback((container: T | null) => {
    if (!container) return
    const update = () =>
      setProps((previous) => {
        const next = readScrollRegion(container)
        return isSameScrollRegion(previous, next) ? previous : next
      })
    // The container's width and the content's width both change overflow.
    const observer = new ResizeObserver(update)
    observer.observe(container)
    for (const child of container.children) observer.observe(child)
    return () => observer.disconnect()
  }, [])
  return { ref, props }
}

export { useScrollRegion }
