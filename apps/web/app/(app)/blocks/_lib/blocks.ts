import { CLI_PACKAGE } from "@fabricator-ui/setup"

import {
  ALL_BLOCKS,
  BLOCK_CATEGORIES,
  BLOCK_TOPICS,
  type BlockFilter,
  filterBlocks,
  getBlockCategory,
} from "@/lib/block-gallery"

// The gallery itself (order, categories, summaries) is shared with the React
// Native demo from lib/block-gallery; the site's own helpers stay here.
export {
  ALL_BLOCKS,
  BLOCK_CATEGORIES,
  BLOCK_FILTERS,
  filterBlocks,
  getBlockCategory,
  getBlockInspiration,
  getBlockSummary,
  getBlockTheme,
  isBlockFilter,
  orderBlocks,
  type BlockFilter,
  type BlockSummary,
} from "@/lib/block-gallery"

type Categorized = { categories: readonly string[] }

export type PackageManager = "npm" | "yarn" | "pnpm" | "bun"

/** "All", then each category that has a block. */
export function getBlockFilters(
  blocks: readonly Categorized[]
): { id: BlockFilter; title: string }[] {
  return [
    { id: ALL_BLOCKS, title: "All" },
    ...BLOCK_CATEGORIES.filter(({ id }) => filterBlocks(blocks, id).length > 0),
  ]
}

export function getFilterHref(filter: BlockFilter) {
  return filter === ALL_BLOCKS ? "/blocks" : `/blocks?category=${filter}`
}

/**
 * Where a link to the page's old sections goes now: a block (#finance-01) has
 * its own page, a topic (#chat) is under its category's filter.
 */
export function getHashHref(
  hash: string,
  blocks: ReadonlyArray<{ name: string }>
) {
  const id = hash.slice(1)
  if (blocks.some(({ name }) => name === id)) return `/blocks/${id}`
  if (!BLOCK_TOPICS.some((topic) => topic.id === id)) return null
  const category = getBlockCategory({ categories: [id] })
  return category ? getFilterHref(category.id) : null
}

export function getBlockNeighbours<T extends { name: string }>(
  blocks: readonly T[],
  name: string
) {
  const index = blocks.findIndex((block) => block.name === name)
  if (index === -1) return { previous: null, next: null }
  return {
    previous: blocks[index - 1] ?? null,
    next: blocks[index + 1] ?? null,
  }
}

/** The block's dependencies that have a docs page, by title. */
export function getComponentLinks(
  dependencies: readonly string[],
  getTitle: (slug: string) => string | undefined
) {
  return [...new Set(dependencies)]
    .flatMap((slug) => {
      const title = getTitle(slug)
      return title ? [{ title, href: `/docs/components/${slug}` }] : []
    })
    .sort((a, b) => a.title.localeCompare(b.title))
}

const RUNNERS: Record<PackageManager, string> = {
  npm: "npx",
  yarn: "yarn dlx",
  pnpm: "pnpm dlx",
  bun: "bunx --bun",
}

export function getCliCommand(packageManager: PackageManager, args: string) {
  return `${RUNNERS[packageManager]} ${CLI_PACKAGE} ${args}`
}

export function getAddCommand(packageManager: PackageManager, name: string) {
  return getCliCommand(packageManager, `add ${name}`)
}
