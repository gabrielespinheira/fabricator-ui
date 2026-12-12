import { COMPONENT_GROUPS, getComponentGroup } from "@/lib/component-groups"

// The /components gallery's filters and the example each card's code comes
// from. Pure, so the server and the browser agree on both.

export const ALL_COMPONENTS = "all"

const GALLERY_FILTERS = [
  ALL_COMPONENTS,
  ...COMPONENT_GROUPS.map(filterId),
] as const

export type GalleryFilter = (typeof GALLERY_FILTERS)[number]

export function isGalleryFilter(value: unknown): value is GalleryFilter {
  return GALLERY_FILTERS.some((filter) => filter === value)
}

// Content was split across several groups. Its old link shows the whole gallery.
export function resolveGalleryFilter(value: string): GalleryFilter {
  if (value === "chat") return "ai"
  if (value === "structure" || value === "overlays") return "layout"
  return isGalleryFilter(value) ? value : ALL_COMPONENTS
}

function filterId(group: string) {
  return group.toLowerCase().replaceAll(" ", "-")
}

function getFilter(slug: string) {
  return filterId(getComponentGroup(slug))
}

/** All, then each group that has a card, in group order. */
export function getGalleryFilters(items: readonly { slug: string }[]) {
  const present = new Set(items.map((item) => getFilter(item.slug)))
  return [
    { id: ALL_COMPONENTS, title: "All" },
    ...COMPONENT_GROUPS.filter((group) => present.has(filterId(group))).map(
      (group) => ({ id: filterId(group), title: group })
    ),
  ]
}

export function filterGalleryItems<Item extends { slug: string }>(
  items: readonly Item[],
  filter: GalleryFilter
): Item[] {
  if (filter === ALL_COMPONENTS) return [...items]
  return items.filter((item) => getFilter(item.slug) === filter)
}

// Cards whose docs demo isn't named `<slug>-demo`.
const EXAMPLE_NAMES: Record<string, string> = {
  "syntax-highlight": "syntax-highlight-line-numbers",
  alert: "alert-status",
}

/** The docs example a card's Code tab shows when it has no playground. */
export function getExampleName(slug: string) {
  return EXAMPLE_NAMES[slug] ?? `${slug}-demo`
}

/** The page's URL with one component's dialog open. */
export function getComponentHref(slug: string) {
  return `/components?component=${slug}`
}

/** The masonry grid's row height, which is also the gap under each card. */
export const GRID_ROW = 12

/** The rows a card of this height spans: itself plus the gap under it. */
export function getRowSpan(height: number) {
  return Math.ceil((height + GRID_ROW) / GRID_ROW)
}
