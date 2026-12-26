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
  // Their docs demos are whole editors; the card holds one thing they do.
  "canvas-agent": "canvas-agent-proposal",
  "canvas-automation": "canvas-automation-run",
  "canvas-diagram": "canvas-diagram-static",
  "canvas-export": "canvas-export-media",
  "canvas-inspector": "canvas-inspector-rows",
  "canvas-live": "canvas-live-comments",
  "canvas-whiteboard": "canvas-whiteboard-static",
  "canvas-wireframe": "canvas-wireframe-prototype",
}

/** The docs example a card's Code tab shows when it has no playground. */
export function getExampleName(slug: string) {
  return EXAMPLE_NAMES[slug] ?? `${slug}-demo`
}

/** The page's URL with one component's dialog open. */
export function getComponentHref(slug: string) {
  return `/components?component=${slug}`
}

/** The masonry grid's row height. Card heights are whole rows. */
export const GRID_ROW = 8

/** The gutter between cards, across and down (DESIGN.md: 16px gutters). */
export const GRID_GAP = 16

const GAP_ROWS = GRID_GAP / GRID_ROW

/** The rows a card of this height fills, rounded up so every gap is exact. */
export function getRowCount(height: number) {
  return Math.max(1, Math.ceil(height / GRID_ROW))
}

export type CardPlacement = {
  /** Zero-based column. */
  column: number
  /** Zero-based first row. */
  row: number
  /** Rows the card fills, without the gap under it. */
  rows: number
}

/**
 * Masonry placement: each card, in order, goes under the shortest column
 * (the leftmost on a tie), one gap below the card above it. On more than one
 * column, each column's last card then grows so every column ends level.
 */
export function placeCards(
  heights: readonly number[],
  columns: number
): CardPlacement[] {
  const count = Math.max(1, Math.floor(columns))
  const bottoms: number[] = Array.from({ length: count }, () => 0)
  const lastInColumn: number[] = Array.from({ length: count }, () => -1)

  const placements = heights.map((height, index) => {
    const column = bottoms.indexOf(Math.min(...bottoms))
    const placement = {
      column,
      row: bottoms[column],
      rows: getRowCount(height),
    }
    bottoms[column] += placement.rows + GAP_ROWS
    lastInColumn[column] = index
    return placement
  })

  if (count > 1) {
    const end = Math.max(...bottoms)
    lastInColumn.forEach((index, column) => {
      if (index >= 0) placements[index].rows += end - bottoms[column]
    })
  }
  return placements
}
