// The Blocks menu: Fabricator's screen blocks, in the site gallery's order and
// sections (lib/block-gallery), each run as its own app by the block viewer.
// Pure, so the routing tests can read it.
import {
  BLOCK_TOPICS,
  getBlockCategory,
  getBlockSummary,
  orderBlocks,
} from "@/lib/block-gallery"
import { fabricatorBlocks } from "@/registry/fabricator/blocks"

export const BLOCKS_HREF = "/blocks"

const TOPICS = BLOCK_TOPICS.filter((topic) => topic.id !== "marketing")

export type BlockCategoryId = (typeof TOPICS)[number]["id"]

export type DemoBlock = {
  name: string
  title: string
  /** The gallery card's line. */
  summary: string
  category: string
}

// Landing pages are for the web, so the menu leaves them out.
export const DEMO_BLOCKS: readonly DemoBlock[] = orderBlocks(fabricatorBlocks)
  .filter((block) => getBlockCategory(block)?.id !== "marketing")
  .map(({ name, title, description, categories }) => ({
    name,
    title,
    summary: getBlockSummary(name, description),
    category: categories[0] ?? "",
  }))

export type BlockSection = {
  id: BlockCategoryId
  title: string
  data: DemoBlock[]
}

/** The gallery's sections that have a block, in its order. */
export function getBlockSections(
  blocks: readonly DemoBlock[] = DEMO_BLOCKS
): BlockSection[] {
  return TOPICS.map(({ id, title }) => ({
    id,
    title,
    data: blocks.filter((block) => block.category === id),
  })).filter((section) => section.data.length > 0)
}

export function isBlockName(name: string) {
  return DEMO_BLOCKS.some((block) => block.name === name)
}

export function getBlockPath(name: string) {
  return `${BLOCKS_HREF}/${name}`
}

/** The block a `/blocks/<name>` path opens, if it names one. */
export function getBlockName(pathname: string) {
  const prefix = `${BLOCKS_HREF}/`
  if (!pathname.startsWith(prefix)) return null
  const name = pathname.slice(prefix.length)
  return isBlockName(name) ? name : null
}

export function getBlockTitle(name: string) {
  return DEMO_BLOCKS.find((block) => block.name === name)?.title ?? name
}

/**
 * Where a `fabricator-ui://blocks…` link goes: the block it names, or the menu
 * for a bare link or a name the demo doesn't have.
 */
export function getBlockLinkPath(segments: readonly string[]) {
  const [name, ...rest] = segments
  if (name && rest.length === 0 && isBlockName(name)) return getBlockPath(name)
  return BLOCKS_HREF
}
