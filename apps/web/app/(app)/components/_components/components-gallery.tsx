"use client"

import * as React from "react"
import { parseAsString, useQueryStates } from "nuqs"

import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/styles/base-fabricator/ui/tabs"
import { GALLERY_ITEMS } from "@/app/(app)/(root)/_components/gallery"

import {
  ALL_COMPONENTS,
  filterGalleryItems,
  getGalleryFilters,
  isGalleryFilter,
  resolveGalleryFilter,
  type GalleryFilter,
} from "../_lib/gallery"
import { ComponentCard } from "./component-card"
import { ComponentDialog } from "./component-dialog"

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
        {/* Masonry: 12px rows (GRID_ROW) with no row gap. Each card spans its
            measured height plus one row of gap, and dense placement puts the
            next card in the shortest column, left to right. */}
        <div className="grid grid-flow-row-dense auto-rows-[12px] grid-cols-1 gap-x-3 md:grid-cols-2 xl:grid-cols-3">
          {items.map((item) => (
            <ComponentCard key={item.slug} item={item} onOpen={open} />
          ))}
        </div>
      </TabsContent>
    </Tabs>
  )
}
