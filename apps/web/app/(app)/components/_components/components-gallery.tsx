"use client"

import * as React from "react"
import { parseAsString, useQueryStates } from "nuqs"

import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/styles/base-fabricator/ui/tabs"
import {
  GALLERY_ITEMS,
  type GalleryItem,
} from "@/app/(app)/(root)/_components/gallery"

import {
  ALL_COMPONENTS,
  filterGalleryItems,
  getGalleryFilters,
  isGalleryFilter,
  placeCards,
  resolveGalleryFilter,
  type GalleryFilter,
} from "../_lib/gallery"
import { ComponentCard, ESTIMATED_HEIGHTS } from "./component-card"
import { ComponentDialog } from "./component-dialog"
import { loadPlaygrounds } from "./playgrounds-loader"

const FILTERS = getGalleryFilters(GALLERY_ITEMS)

const queryParsers = {
  category: parseAsString.withDefault(ALL_COMPONENTS),
  component: parseAsString,
}

/**
 * The gallery, with its filter and its open component in the URL, so a link
 * opens the same view. The server can't read the query of a static page, so
 * it sends every card (the page's Suspense fallback).
 */
export function ComponentsGallery({
  descriptions,
}: {
  descriptions: Readonly<Record<string, string>>
}) {
  const [{ category, component }, setQuery] = useQueryStates(queryParsers)
  const openItem = GALLERY_ITEMS.find((item) => item.slug === component) ?? null
  // Opening pushes a history entry, so Back closes the dialog.
  const openComponent = React.useCallback(
    (slug: string) => void setQuery({ component: slug }, { history: "push" }),
    [setQuery]
  )

  // The playgrounds load once the page is idle, so a dialog opens at once.
  React.useEffect(() => {
    const preload = () => void loadPlaygrounds().catch(() => {})
    if (typeof requestIdleCallback !== "function") {
      const timeout = setTimeout(preload, 2000)
      return () => clearTimeout(timeout)
    }
    const handle = requestIdleCallback(preload, { timeout: 4000 })
    return () => cancelIdleCallback(handle)
  }, [])

  const filter = resolveGalleryFilter(category)
  return (
    <>
      <ComponentsGalleryView
        filter={
          FILTERS.some(({ id }) => id === filter) ? filter : ALL_COMPONENTS
        }
        onFilterChange={(next) => void setQuery({ category: next })}
        onOpen={openComponent}
      />
      <ComponentDialog
        item={openItem}
        description={openItem ? descriptions[openItem.slug] : undefined}
        onClose={() => void setQuery({ component: null })}
      />
    </>
  )
}

export function ComponentsGalleryView({
  filter,
  onFilterChange,
  onOpen,
}: {
  filter: GalleryFilter
  onFilterChange?: (filter: GalleryFilter) => void
  onOpen?: (slug: string) => void
}) {
  const items = React.useMemo(
    () => filterGalleryItems(GALLERY_ITEMS, filter),
    [filter]
  )
  const open = React.useCallback((slug: string) => onOpen?.(slug), [onOpen])
  const { gridRef, placements, onMeasure } = useMasonry(items)

  return (
    <Tabs
      value={filter}
      onValueChange={(next) => {
        if (isGalleryFilter(next)) onFilterChange?.(next)
      }}
      className="gap-6"
    >
      <div className="-mx-3 scrollbar-hide flex scroll-fade-x justify-center-safe overflow-x-auto px-3 sm:-mx-4 sm:px-4">
        <TabsList aria-label="Filter by group">
          {FILTERS.map(({ id, title }) => (
            <TabsTrigger key={id} value={id}>
              {title}
            </TabsTrigger>
          ))}
        </TabsList>
      </div>
      <TabsContent value={filter}>
        <p className="sr-only" role="status">
          {items.length} components
        </p>
        {/* Masonry on 8px rows (GRID_ROW) with no row gap: each card is
            placed under the shortest column, 16px (GRID_GAP) below the card
            above, and fills whole rows, so every gutter is the same 16px. */}
        <div
          ref={gridRef}
          className="grid grid-flow-row-dense auto-rows-[8px] grid-cols-1 gap-x-4 md:grid-cols-2 xl:grid-cols-3"
        >
          {items.map((item, index) => (
            <ComponentCard
              key={item.slug}
              item={item}
              placement={placements?.[index]}
              onOpen={open}
              onMeasure={onMeasure}
            />
          ))}
        </div>
      </TabsContent>
    </Tabs>
  )
}

/**
 * Places the cards once the grid knows its columns, from each card's tallest
 * measured height at this width (or its estimate until it measures). Heights
 * arriving together, as demos load, are placed in one frame.
 */
function useMasonry(items: readonly GalleryItem[]) {
  const gridRef = React.useRef<HTMLDivElement>(null)
  const pending = React.useRef(new Map<string, number>())
  const frame = React.useRef(0)
  const [columns, setColumns] = React.useState(0)
  const [heights, setHeights] = React.useState<ReadonlyMap<string, number>>(
    () => new Map()
  )

  React.useEffect(() => {
    const grid = gridRef.current
    if (!grid) return
    let width = 0
    const observer = new ResizeObserver(([entry]) => {
      const next = entry?.contentRect.width ?? 0
      if (next === width) return
      // A new width re-measures every card from scratch.
      if (width) setHeights(new Map())
      width = next
      const template = getComputedStyle(grid).gridTemplateColumns
      setColumns(template.split(" ").filter(Boolean).length)
    })
    observer.observe(grid)
    return () => {
      observer.disconnect()
      cancelAnimationFrame(frame.current)
    }
  }, [])

  const onMeasure = React.useCallback((slug: string, height: number) => {
    pending.current.set(slug, height)
    cancelAnimationFrame(frame.current)
    frame.current = requestAnimationFrame(() => {
      const next = pending.current
      pending.current = new Map()
      // A card only grows at one width: a demo that collapses as it replays
      // keeps its space, so the cards under it never jump.
      setHeights((current) => {
        const grown = [...next].filter(
          ([key, value]) => value > (current.get(key) ?? 0)
        )
        return grown.length ? new Map([...current, ...grown]) : current
      })
    })
  }, [])

  const placements = React.useMemo(() => {
    if (!columns) return undefined
    const measured = items.map(
      (item) => heights.get(item.slug) ?? ESTIMATED_HEIGHTS[item.height]
    )
    return placeCards(measured, columns)
  }, [items, columns, heights])

  return { gridRef, placements, onMeasure }
}
