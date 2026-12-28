"use client"

import * as React from "react"
import { Maximize2Icon } from "@fabricator-ui/icons"

import { Badge } from "@/styles/base-fabricator/ui/badge"
import { Button } from "@/styles/base-fabricator/ui/button"
import { type GalleryItem } from "@/app/(app)/(root)/_components/gallery"

import {
  type CardPlacement,
  getRowCount,
  GRID_GAP,
  GRID_ROW,
} from "../_lib/gallery"
import { prefetchExampleSource } from "./component-code"
import { ComponentDemo } from "./component-demo"
import { loadPlaygrounds } from "./playgrounds-loader"

// A guess at each card's height for the first paint, before it measures its
// demo; the card then takes exactly what the demo needs.
export const ESTIMATED_HEIGHTS = { sm: 296, md: 360, lg: 424 }

// The card's padding around its demo (pt-16 pb-10) and its least height.
const PADDING_Y = 64 + 40
const MIN_HEIGHT = 280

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

/** Reports the card's natural height (its demo plus padding) as it loads. */
function useNaturalHeight(onMeasure: (height: number) => void) {
  const ref = React.useRef<HTMLDivElement>(null)
  const report = React.useEffectEvent(onMeasure)

  React.useEffect(() => {
    const element = ref.current
    if (!element) return
    const observer = new ResizeObserver(([entry]) => {
      const height = entry?.borderBoxSize[0]?.blockSize
      if (height === undefined) return
      report(Math.max(MIN_HEIGHT, Math.ceil(height) + PADDING_Y))
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  return ref
}

/**
 * A live demo on a card, as tall as the demo needs. The demo stays usable in place; the corner button,
 * or a click on the card around the demo, opens the component.
 */
export const ComponentCard = React.memo(function ComponentCard({
  item,
  placement,
  onOpen,
  onMeasure,
}: {
  item: GalleryItem
  /** Where the masonry puts the card; none until the grid has measured. */
  placement?: CardPlacement
  onOpen: (slug: string) => void
  onMeasure: (slug: string, height: number) => void
}) {
  function openFromCard(event: React.MouseEvent<HTMLElement>) {
    const { target, currentTarget } = event
    // Clicks bubble from portals (an open menu) through React's tree.
    if (!(target instanceof Element) || !currentTarget.contains(target)) return
    if (target.closest(INTERACTIVE)) return
    onOpen(item.slug)
  }

  const contentRef = useNaturalHeight((height) => onMeasure(item.slug, height))
  // Before placement (the server's render), cards flow in order at their
  // estimated height.
  const rows = placement?.rows ?? getRowCount(ESTIMATED_HEIGHTS[item.height])
  const style: React.CSSProperties = placement
    ? {
        gridColumn: placement.column + 1,
        gridRow: `${placement.row + 1} / span ${rows}`,
        height: rows * GRID_ROW,
      }
    : {
        gridRowEnd: `span ${rows + GRID_GAP / GRID_ROW}`,
        height: rows * GRID_ROW,
      }

  return (
    <article
      data-component-card=""
      onClick={openFromCard}
      // About to open: its playground or its code starts loading, so the
      // dialog and its Code tab are ready.
      onPointerEnter={() => {
        loadPlaygrounds().then(
          ({ PLAYGROUNDS }) => {
            if (!PLAYGROUNDS[item.slug]) prefetchExampleSource(item.slug)
          },
          () => {}
        )
      }}
      style={style}
      className="group/card relative flex cursor-pointer items-center justify-center self-start overflow-hidden rounded-[28px] bg-surface-3 px-6 pt-16 pb-10 shadow-surface-1 dark:bg-surface-2 dark:shadow-surface-2"
    >
      <Badge variant="secondary" className="absolute top-4 left-4 z-10">
        {item.isNew && (
          <span aria-hidden className="size-1.5 rounded-full bg-info-mark" />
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
      <div
        ref={contentRef}
        className="flex w-full max-w-full min-w-0 cursor-auto items-center justify-center"
      >
        <ComponentDemo item={item} />
      </div>
    </article>
  )
})
