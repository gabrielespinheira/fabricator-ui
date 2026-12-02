"use client"

import * as React from "react"
import { Maximize2Icon } from "@fabricator-ui/icons"

import { Badge } from "@/styles/base-fabricator/ui/badge"
import { Button } from "@/styles/base-fabricator/ui/button"
import { type GalleryItem } from "@/app/(app)/(root)/_components/gallery"

import { getRowSpan } from "../_lib/gallery"
import { ComponentDemo } from "./component-demo"

// A guess at each card's height for the first paint, before it measures its
// demo; the card then spans exactly what the demo needs.
const ESTIMATED_HEIGHTS = { sm: 300, md: 360, lg: 420 }

// What a click inside the live demo is meant for. A click anywhere else on
// the card opens it.
const INTERACTIVE = [
  "a",
  "button",
  "input",
  "textarea",
  "select",
  "label",
  "[contenteditable='true']",
  "[role='button']",
  "[role='checkbox']",
  "[role='menuitem']",
  "[role='option']",
  "[role='radio']",
  "[role='slider']",
  "[role='switch']",
  "[role='tab']",
  "[role='textbox']",
].join(",")

/** The rows a card spans, kept to its measured height as its demo loads. */
function useRowSpan(estimate: number) {
  const ref = React.useRef<HTMLElement>(null)
  const [span, setSpan] = React.useState(() => getRowSpan(estimate))

  React.useEffect(() => {
    const element = ref.current
    if (!element) return
    const observer = new ResizeObserver(([entry]) => {
      const height = entry?.borderBoxSize[0]?.blockSize
      if (height) setSpan(getRowSpan(height))
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  return { ref, span }
}

/**
 * A live demo on a card, as tall as the demo needs. The demo stays usable in place; the corner button,
 * or a click on the card around the demo, opens the component.
 */
export const ComponentCard = React.memo(function ComponentCard({
  item,
  onOpen,
}: {
  item: GalleryItem
  onOpen: (slug: string) => void
}) {
  function openFromCard(event: React.MouseEvent<HTMLElement>) {
    const { target, currentTarget } = event
    // Clicks bubble from portals (an open menu) through React's tree.
    if (!(target instanceof Element) || !currentTarget.contains(target)) return
    if (target.closest(INTERACTIVE)) return
    onOpen(item.slug)
  }

  const { ref, span } = useRowSpan(ESTIMATED_HEIGHTS[item.height])

  return (
    <article
      ref={ref}
      data-component-card=""
      onClick={openFromCard}
      style={{ gridRowEnd: `span ${span}` }}
      className="group/card relative flex min-h-[280px] cursor-pointer items-center justify-center self-start overflow-hidden rounded-[28px] bg-surface-3 px-6 pt-16 pb-10 shadow-surface-1 dark:bg-surface-2 dark:shadow-surface-2"
    >
      <Badge variant="secondary" className="absolute top-4 left-4 z-10">
        {item.isNew && (
          <span aria-hidden className="size-1.5 rounded-full bg-info" />
        )}
        {item.title}
        {item.isNew && <span className="sr-only">(new)</span>}
      </Badge>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={`Open ${item.title}`}
        aria-haspopup="dialog"
        onClick={() => onOpen(item.slug)}
        className="absolute top-3 right-3 z-10 rounded-full opacity-0 transition-opacity group-hover/card:opacity-100 focus-visible:opacity-100 pointer-coarse:opacity-100"
      >
        <Maximize2Icon />
      </Button>
      <div className="flex w-full max-w-full min-w-0 cursor-auto items-center justify-center">
        <ComponentDemo item={item} />
      </div>
    </article>
  )
})
