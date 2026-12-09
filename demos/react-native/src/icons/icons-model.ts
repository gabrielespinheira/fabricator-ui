import type { CatalogEntry } from "@fabricator-ui/icons/catalog"

export const GRID_GAP = 8

/** The website's tiles: 4.75rem, or 6rem from a 32px preview up. */
function getMinTile(size: number) {
  return size >= 32 ? 96 : 76
}

/** How many tiles a row of `width` holds, and each tile's width. */
export function getGridColumns(width: number, size: number) {
  if (width <= 0) return { columns: 0, tile: 0 }
  const columns = Math.max(
    3,
    Math.floor((width + GRID_GAP) / (getMinTile(size) + GRID_GAP))
  )
  return { columns, tile: (width - GRID_GAP * (columns - 1)) / columns }
}

export function getIconKey(entry: Pick<CatalogEntry, "set" | "name">) {
  return `${entry.set}:${entry.name}`
}
