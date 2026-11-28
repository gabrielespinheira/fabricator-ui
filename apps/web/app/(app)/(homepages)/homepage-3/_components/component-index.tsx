"use client"

import * as React from "react"
import Link from "next/link"

import { COMPONENT_GROUPS, getComponentGroup } from "@/lib/component-groups"
import {
  FluidHoverHighlight,
  useFluidHover,
  useMergedRef,
} from "@/styles/base-fabricator/lib/fluid-hover"
import {
  GALLERY_ITEMS,
  GalleryCard,
  type GalleryItem,
} from "@/app/(app)/(root)/_components/gallery"

const GROUPS = COMPONENT_GROUPS.map((group) => ({
  group,
  items: GALLERY_ITEMS.filter(
    (item) => getComponentGroup(item.slug) === group
  ).sort((a, b) => a.title.localeCompare(b.title)),
})).filter(({ items }) => items.length > 0)

function GroupList({
  group,
  items,
  activeSlug,
  onPreview,
}: {
  group: string
  items: GalleryItem[]
  activeSlug: string
  onPreview: (slug: string) => void
}) {
  const fluid = useFluidHover<HTMLUListElement>({ items: "[data-item]" })
  const ref = useMergedRef(fluid.attach)

  return (
    <div className="flex break-inside-avoid flex-col gap-2 pb-8">
      <h3 className="px-2.5 text-[13px] font-medium text-muted-foreground">
        {group}
        <span className="ms-1.5 tabular-nums">{items.length}</span>
      </h3>
      <ul ref={ref} {...fluid.props} className="relative isolate flex flex-col">
        <FluidHoverHighlight hover={fluid.hover} />
        {items.map((item) => (
          <li key={item.slug}>
            <Link
              data-item=""
              href={`/docs/components/base/${item.slug}`}
              aria-current={activeSlug === item.slug ? "true" : undefined}
              onPointerEnter={() => onPreview(item.slug)}
              onFocus={() => onPreview(item.slug)}
              className="flex h-8 items-center rounded-lg px-2.5 text-[14px] text-foreground/75 outline-none focus-visible:ring-2 focus-visible:ring-focus-ring aria-[current]:font-medium aria-[current]:text-foreground data-fluid-hover-active:text-foreground"
            >
              {item.title}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}

// Every component by group. Pointing at a name, or tabbing to it, shows the
// live component beside the list.
export function ComponentIndex() {
  const [activeSlug, setActiveSlug] = React.useState("dropdown-menu")
  const activeItem = GALLERY_ITEMS.find((item) => item.slug === activeSlug)
  if (!activeItem) throw new Error(`No gallery card for ${activeSlug}`)

  return (
    <div className="grid gap-10 lg:grid-cols-12">
      <div className="columns-2 gap-6 sm:columns-3 lg:col-span-7">
        {GROUPS.map(({ group, items }) => (
          <GroupList
            key={group}
            group={group}
            items={items}
            activeSlug={activeSlug}
            onPreview={setActiveSlug}
          />
        ))}
      </div>
      <div className="hidden lg:col-span-5 lg:block">
        <div className="sticky top-24 text-base [&_article]:h-[28rem]! [&_article]:min-h-0!">
          <GalleryCard key={activeItem.slug} item={activeItem} />
        </div>
      </div>
    </div>
  )
}
