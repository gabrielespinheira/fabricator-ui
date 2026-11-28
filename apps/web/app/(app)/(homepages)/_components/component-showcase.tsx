"use client"

import * as React from "react"

import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/styles/base-fabricator/ui/tabs"
import {
  GALLERY_ITEMS,
  GalleryCard,
} from "@/app/(app)/(root)/_components/gallery"

// Six live components per job. Cards render the docs demos, loaded as they
// scroll near.
export const SHOWCASE_COLLECTIONS = [
  {
    id: "forms",
    label: "Forms",
    slugs: [
      "slide-to-confirm",
      "password-strength",
      "date-picker",
      "time-input",
      "color-picker",
      "multi-select",
    ],
  },
  {
    id: "menus",
    label: "Menus and overlays",
    slugs: [
      "dropdown-menu",
      "command",
      "combobox",
      "hover-card",
      "toast",
      "tooltip",
    ],
  },
  {
    id: "data",
    label: "Data and charts",
    slugs: [
      "area-chart",
      "donut-chart",
      "heat-calendar",
      "segmented-meter",
      "funnel-chart",
      "delta",
    ],
  },
  {
    id: "chat",
    label: "Chat and AI",
    slugs: [
      "message",
      "chat-input",
      "model-picker",
      "bubble",
      "marker",
      "markdown",
    ],
  },
  {
    id: "motion",
    label: "Motion",
    slugs: [
      "hold-button",
      "morph-island",
      "stepper",
      "text-motion",
      "blueprint",
      "switch",
    ],
  },
] as const

type CollectionId = (typeof SHOWCASE_COLLECTIONS)[number]["id"]

function isCollectionId(value: unknown): value is CollectionId {
  return SHOWCASE_COLLECTIONS.some((collection) => collection.id === value)
}

export function getGalleryItems(slugs: readonly string[]) {
  return slugs.map((slug) => {
    const item = GALLERY_ITEMS.find((candidate) => candidate.slug === slug)
    if (!item) throw new Error(`No gallery card for ${slug}`)
    return item
  })
}

export function ComponentShowcase() {
  const [active, setActive] = React.useState<CollectionId>("forms")

  return (
    <Tabs
      value={active}
      onValueChange={(value) => {
        if (isCollectionId(value)) setActive(value)
      }}
      className="flex flex-col gap-6"
    >
      <div className="-mx-4 scrollbar-hide flex scroll-fade-x overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <TabsList aria-label="Components by job">
          {SHOWCASE_COLLECTIONS.map((collection) => (
            <TabsTrigger key={collection.id} value={collection.id}>
              {collection.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </div>
      {SHOWCASE_COLLECTIONS.map((collection) => (
        <TabsContent
          key={collection.id}
          value={collection.id}
          className="grid gap-3 text-base md:grid-cols-2 xl:grid-cols-3"
        >
          {getGalleryItems(collection.slugs).map((item) => (
            <GalleryCard key={item.slug} item={item} />
          ))}
        </TabsContent>
      ))}
    </Tabs>
  )
}
