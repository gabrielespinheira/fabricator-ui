// How Markdown and the Editor draw a flat document: consecutive list items
// grouped into nested lists, and typed reads of the attributes blocks keep as
// JSON. Pure, so the website and the native tree render from the same rules.
import {
  type EditorBlock,
  type EditorInline,
  type EditorJson,
  type EditorMark,
  normalizeRuns,
} from "./editor-model"

type MarkdownListItem = {
  block: EditorBlock
  /** Paragraphs that continue this item and lists nested under it, in order. */
  children: MarkdownTreeNode[]
}

type MarkdownTreeNode =
  | { kind: "block"; block: EditorBlock }
  | {
      kind: "list"
      ordered: boolean
      /** The first item's number, for an ordered list. */
      start: number
      items: MarkdownListItem[]
    }

type MarkdownTableAlign = "left" | "center" | "right" | null

const LIST_TYPES: ReadonlySet<string> = new Set([
  "bulleted",
  "numbered",
  "task",
])

function isListBlock(block: EditorBlock) {
  return LIST_TYPES.has(block.type)
}

function isOrderedList(block: EditorBlock) {
  return block.type === "numbered"
}

function getNumber(value: EditorJson | undefined, fallback: number) {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback
}

/**
 * Collects one list starting at `start`: items at the first item's depth,
 * with deeper items and indented paragraphs nested under the item before
 * them. Stops at a block no deeper than the list that isn't one of its items,
 * a shallower item, or an item of the other kind (ordered or not) at the
 * same depth.
 */
function collectList(
  blocks: readonly EditorBlock[],
  start: number,
  minimumIndent: number
): { node: MarkdownTreeNode; end: number } {
  const first = blocks[start]
  if (!first) throw new RangeError(`No block at ${start} to start a list`)
  const ordered = isOrderedList(first)
  const items: MarkdownListItem[] = []
  let index = start
  let block = blocks[index]
  while (block) {
    const lastItem = items.at(-1)
    if (!isListBlock(block)) {
      // A deeper paragraph continues the item before it, inside its <li>.
      if (block.indent <= minimumIndent || !lastItem) break
      lastItem.children.push({ kind: "block", block })
      index += 1
      block = blocks[index]
      continue
    }
    if (block.indent > minimumIndent && lastItem) {
      const nested = collectList(blocks, index, block.indent)
      lastItem.children.push(nested.node)
      index = nested.end
      block = blocks[index]
      continue
    }
    if (block.indent < minimumIndent && lastItem) break
    if (lastItem && isOrderedList(block) !== ordered) break
    items.push({ block, children: [] })
    index += 1
    block = blocks[index]
  }
  return {
    node: {
      kind: "list",
      ordered,
      start: getNumber(first.attrs.number, 1),
      items,
    },
    end: index,
  }
}

function getMarkdownTree(blocks: readonly EditorBlock[]): MarkdownTreeNode[] {
  const nodes: MarkdownTreeNode[] = []
  let index = 0
  let block = blocks[index]
  while (block) {
    if (!isListBlock(block)) {
      nodes.push({ kind: "block", block })
      index += 1
    } else {
      const list = collectList(blocks, index, block.indent)
      nodes.push(list.node)
      index = list.end
    }
    block = blocks[index]
  }
  return nodes
}

function isSameItems(
  previous: readonly MarkdownListItem[],
  next: readonly MarkdownListItem[]
): boolean {
  return (
    previous.length === next.length &&
    previous.every((item, index) => {
      const other = next[index]
      return (
        other !== undefined &&
        item.block === other.block &&
        isSameNodes(item.children, other.children)
      )
    })
  )
}

function isSameNodes(
  previous: readonly MarkdownTreeNode[],
  next: readonly MarkdownTreeNode[]
): boolean {
  return (
    previous.length === next.length &&
    previous.every((node, index) => {
      const other = next[index]
      return other !== undefined && isSameMarkdownNode(node, other)
    })
  )
}

/**
 * Two nodes that draw the same: built from the same block objects. A tree is
 * new at every parse, while a block that reads as it did keeps its object.
 */
function isSameMarkdownNode(
  previous: MarkdownTreeNode,
  next: MarkdownTreeNode
): boolean {
  if (previous.kind === "block") {
    return next.kind === "block" && previous.block === next.block
  }
  return (
    next.kind === "list" &&
    previous.ordered === next.ordered &&
    previous.start === next.start &&
    isSameItems(previous.items, next.items)
  )
}

function getHeadingLevel(block: EditorBlock) {
  return Math.min(Math.max(Math.round(getNumber(block.attrs.level, 1)), 1), 6)
}

function isTaskChecked(block: EditorBlock) {
  return block.attrs.checked === true
}

function getStringAttribute(block: EditorBlock, name: string) {
  const value = block.attrs[name]
  return typeof value === "string" ? value : null
}

function isJsonObject(
  value: EditorJson | undefined
): value is { readonly [key: string]: EditorJson } {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function readMark(value: EditorJson): EditorMark | null {
  if (!isJsonObject(value) || typeof value.type !== "string") return null
  const attrs = value.attrs
  if (!isJsonObject(attrs)) return { type: value.type }
  const entries = Object.entries(attrs).filter(
    (entry): entry is [string, string] => typeof entry[1] === "string"
  )
  return { type: value.type, attrs: Object.fromEntries(entries) }
}

function readRun(value: EditorJson): EditorInline | null {
  if (!isJsonObject(value) || typeof value.text !== "string") return null
  const marks = Array.isArray(value.marks)
    ? value.marks.flatMap((mark: EditorJson) => readMark(mark) ?? [])
    : []
  return {
    text: value.text,
    ...(marks.length ? { marks } : {}),
    ...(value.raw === true ? { raw: true as const } : {}),
  }
}

function readCell(value: EditorJson): EditorInline[] {
  if (!Array.isArray(value)) return []
  return normalizeRuns(value.flatMap((run: EditorJson) => readRun(run) ?? []))
}

/** A table's cells as runs, row 0 the header. Malformed cells read as empty. */
function getTableRows(block: EditorBlock): EditorInline[][][] {
  const rows = block.attrs.rows
  if (!Array.isArray(rows)) return []
  return rows.map((row: EditorJson) =>
    Array.isArray(row) ? row.map(readCell) : []
  )
}

function getTableAlign(block: EditorBlock): MarkdownTableAlign[] {
  const align = block.attrs.align
  if (!Array.isArray(align)) return []
  return align.map((value: EditorJson) =>
    value === "left" || value === "center" || value === "right" ? value : null
  )
}

const LINKED_IMAGE = /^!\[([^\]]*)\]\((\S+?)(?:\s+"([^"]*)")?\)$/

/** The picture a link wraps, `[![alt](src)](href)`, and that link. */
function getLinkedImage(run: EditorInline) {
  if (!run.raw) return undefined
  const link = run.marks?.find((mark) => mark.type === "link")
  const match = link && LINKED_IMAGE.exec(run.text)
  if (!link || !match) return undefined
  const [, alt = "", src = "", title] = match
  return { src, alt, title, link }
}

export {
  getHeadingLevel,
  getLinkedImage,
  getMarkdownTree,
  getStringAttribute,
  getTableAlign,
  getTableRows,
  isListBlock,
  isSameMarkdownNode,
  isTaskChecked,
}
export type { MarkdownListItem, MarkdownTableAlign, MarkdownTreeNode }
