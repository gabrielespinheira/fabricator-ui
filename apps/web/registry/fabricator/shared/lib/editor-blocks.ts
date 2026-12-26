// Working on whole blocks: moving, duplicating and removing one with
// everything nested under it, and the "/" menu's text. Pure, on top of the
// editor's operations, so each action is one undo step and a surface only has
// to say which block and where.

import type { EditorCommand, EditorCommandContext } from "./editor-commands"
import { getSelectionRange, isPlainTextBlock } from "./editor-input"
import type { EditorKitRuntime } from "./editor-kit"
import {
  createBlock,
  createBlockId,
  type EditorBlock,
  type EditorDocument,
  type EditorSelection,
  getBlockIndex,
  getBlockText,
  isVoidBlock,
  normalizeIndents,
} from "./editor-model"
import {
  applyTransaction,
  createSelection,
  type EditorOperation,
  type EditorState,
  insertBlocks,
  removeBlocks,
  replaceRange,
} from "./editor-transaction"

type EditorBlockContext = { now?: number; createId?: () => string }

/** A block and what is nested under it: `start` up to, not including, `end`. */
type EditorBlockGroup = { start: number; end: number }

type EditorSlashQuery = {
  blockId: string
  /** The slash and what follows it, as offsets in the block's text. */
  from: number
  to: number
  query: string
}

// MARK: Groups

function getGroupEnd(blocks: readonly EditorBlock[], start: number) {
  const indent = blocks[start]?.indent ?? 0
  let end = start + 1
  while ((blocks[end]?.indent ?? -1) > indent) end += 1
  return end
}

function getBlockGroup(
  document: Pick<EditorDocument, "blocks">,
  id: string
): EditorBlockGroup | null {
  const start = getBlockIndex(document, id)
  if (start === -1) return null
  return { start, end: getGroupEnd(document.blocks, start) }
}

/**
 * Where a block can go, as indices to insert before: never inside itself, and
 * never between an item at its own level and that item's children, which
 * would hand the children to it.
 */
function getBlockDropIndices(
  document: Pick<EditorDocument, "blocks">,
  id: string
): number[] {
  const { blocks } = document
  const group = getBlockGroup(document, id)
  if (!group) return []
  const indent = blocks[group.start]?.indent ?? 0
  const indices: number[] = []
  for (const [index, block] of blocks.entries()) {
    if (index > group.start && index < group.end) continue
    if (block.indent <= indent) indices.push(index)
  }
  return [...indices, blocks.length]
}

// MARK: Rearranging

/** The block without the blank lines that led to it, which its new place decides. */
function withoutSeparator(block: EditorBlock): EditorBlock {
  if (!block.source) return block
  // Nested Markdown is written at its parent's column, so it's written again.
  if (block.indent > 0) {
    const { source: _source, ...rest } = block
    return rest
  }
  return { ...block, source: { ...block.source, before: null } }
}

/**
 * Numbers the ordered lists whose items changed places, from the smallest
 * number the list had. A list written 1. 1. 1. keeps doing so.
 */
function renumberLists(
  before: readonly EditorBlock[],
  after: readonly EditorBlock[]
): readonly EditorBlock[] {
  const previousIds = new Map<string, string | null>()
  for (const run of getNumberedRuns(before)) {
    run.forEach((index, position) => {
      const id = before[index]?.id
      const last = before[run[position - 1] ?? -1]?.id ?? null
      if (id) previousIds.set(id, last)
    })
  }
  const result = [...after]
  for (const run of getNumberedRuns(after)) {
    const items = run.flatMap((index) => {
      const block = after[index]
      return block ? [{ index, block }] : []
    })
    const isSameOrder = items.every(
      ({ block }, position) =>
        previousIds.get(block.id) === (items[position - 1]?.block.id ?? null)
    )
    const numbers = items.flatMap(({ block }) =>
      typeof block.attrs.number === "number" ? [block.attrs.number] : []
    )
    if (isSameOrder || numbers.length === 0) continue
    if (items.length > 1 && new Set(numbers).size === 1) continue
    const start = Math.min(...numbers)
    items.forEach(({ index, block }, position) => {
      const number = start + position
      if (block.attrs.number === number) return
      result[index] = { ...block, attrs: { ...block.attrs, number } }
    })
  }
  return result
}

/** Each ordered list's items, as indices, skipping what is nested in them. */
function getNumberedRuns(blocks: readonly EditorBlock[]) {
  const runs: number[][] = []
  const open: ({ indent: number; run: number[] } | undefined)[] = []
  for (const [index, block] of blocks.entries()) {
    open.length = Math.min(open.length, block.indent + 1)
    if (block.type !== "numbered") {
      open.length = Math.min(open.length, block.indent)
      continue
    }
    const current = open[block.indent]
    if (current) {
      current.run.push(index)
      continue
    }
    const run = [index]
    runs.push(run)
    open[block.indent] = { indent: block.indent, run }
  }
  return runs
}

/** The remove and insert that turn one list of blocks into another. */
function getReplacement(
  before: readonly EditorBlock[],
  after: readonly EditorBlock[]
): EditorOperation[] {
  let start = 0
  while (
    start < before.length &&
    start < after.length &&
    before[start] === after[start]
  ) {
    start += 1
  }
  let tail = 0
  while (
    tail < before.length - start &&
    tail < after.length - start &&
    before[before.length - 1 - tail] === after[after.length - 1 - tail]
  ) {
    tail += 1
  }
  const removed = before.length - tail - start
  const inserted = after.slice(start, after.length - tail)
  return [
    ...(removed > 0 ? [removeBlocks(start, removed)] : []),
    ...(inserted.length > 0 ? [insertBlocks(start, inserted)] : []),
  ]
}

/** Commits a new arrangement of the blocks as one undo step. */
function rearrange(
  state: EditorState,
  blocks: readonly EditorBlock[],
  selection: EditorSelection | null,
  context: EditorBlockContext
) {
  const before = state.document.blocks
  const previous = new Map(
    before.map((block, index) => [block.id, before[index - 1]?.id ?? null])
  )
  // A block after a new neighbour can't keep the separator it had.
  const separated = normalizeIndents(blocks).map((block, index, all) =>
    previous.get(block.id) === (all[index - 1]?.id ?? null)
      ? block
      : withoutSeparator(block)
  )
  const operations = getReplacement(before, renumberLists(before, separated))
  if (operations.length === 0) return null
  return applyTransaction(state, {
    operations,
    selectionBefore: state.selection,
    selectionAfter: selection,
    origin: "command",
    time: context.now ?? 0,
  })
}

/** Moves a block, with its children, before the block now at `index`. */
function moveBlock(
  state: EditorState,
  id: string,
  index: number,
  context: EditorBlockContext = {}
): EditorState | null {
  const { document } = state
  const group = getBlockGroup(document, id)
  if (!group || index === group.start || index === group.end) return null
  if (!getBlockDropIndices(document, id).includes(index)) return null
  const moved = document.blocks.slice(group.start, group.end)
  const rest = document.blocks.toSpliced(group.start, moved.length)
  const target = index > group.start ? index - moved.length : index
  return rearrange(
    state,
    rest.toSpliced(target, 0, ...moved),
    state.selection,
    context
  )
}

/** The place one step before or after a block, or null at an end. */
function getStepIndex(
  document: Pick<EditorDocument, "blocks">,
  id: string,
  step: 1 | -1
) {
  const group = getBlockGroup(document, id)
  if (!group) return null
  const indices = getBlockDropIndices(document, id)
  const index =
    step === -1
      ? indices.findLast((item) => item < group.start)
      : indices.find((item) => item > group.end)
  return index ?? null
}

function canMoveBlock(
  document: Pick<EditorDocument, "blocks">,
  id: string,
  step: 1 | -1
) {
  return getStepIndex(document, id, step) !== null
}

/** Moves a block one place up (-1) or down (1). */
function moveBlockBy(
  state: EditorState,
  id: string,
  step: 1 | -1,
  context: EditorBlockContext = {}
): EditorState | null {
  const index = getStepIndex(state.document, id, step)
  return index === null ? null : moveBlock(state, id, index, context)
}

// MARK: Adding and removing

function duplicateBlock(
  state: EditorState,
  id: string,
  context: EditorBlockContext = {}
): EditorState | null {
  const { document } = state
  const group = getBlockGroup(document, id)
  if (!group) return null
  const createId = context.createId ?? createBlockId
  const copies = document.blocks
    .slice(group.start, group.end)
    .map(({ source: _source, ...block }) => ({ ...block, id: createId() }))
  const [first] = copies
  if (!first) return null
  const caret = {
    blockId: first.id,
    offset: isVoidBlock(first) ? 0 : getBlockText(first).length,
  }
  return rearrange(
    state,
    document.blocks.toSpliced(group.end, 0, ...copies),
    createSelection(caret),
    context
  )
}

/** Adds a paragraph after a block and its children, with the caret in it. */
function insertBlockBelow(
  state: EditorState,
  id: string,
  context: EditorBlockContext & { text?: string } = {}
): EditorState | null {
  const { document } = state
  const group = getBlockGroup(document, id)
  if (!group) return null
  const { text = "", createId = createBlockId } = context
  const block = createBlock({ id: createId(), type: "paragraph" }, text)
  return rearrange(
    state,
    document.blocks.toSpliced(group.end, 0, block),
    createSelection({ blockId: block.id, offset: text.length }),
    context
  )
}

/** Removes a block with its children, leaving the caret in what follows. */
function removeBlock(
  state: EditorState,
  id: string,
  context: EditorBlockContext = {}
): EditorState | null {
  const { document } = state
  const group = getBlockGroup(document, id)
  if (!group) return null
  const rest = document.blocks.toSpliced(group.start, group.end - group.start)
  const next = rest[group.start]
  const previous = rest[group.start - 1]
  const emptied = createBlock({
    id: (context.createId ?? createBlockId)(),
    type: "paragraph",
  })
  const landing = next ?? previous ?? emptied
  const caret = {
    blockId: landing.id,
    offset:
      next || !previous || isVoidBlock(landing)
        ? 0
        : getBlockText(landing).length,
  }
  return rearrange(
    state,
    rest.length > 0 ? rest : [emptied],
    createSelection(caret),
    context
  )
}

// MARK: The slash menu

// At the start or after a space, then words with no second slash: "/head"
// and "/to do", not "and/or", "/usr/bin" or a slash left alone by a space.
const SLASH_PATTERN = /(?:^|\s)\/((?:[^\s/][^/\n]{0,30})?)$/u

/** The "/" command being typed at the caret, or null. */
function getSlashQuery(
  state: Pick<EditorState, "document" | "selection">
): EditorSlashQuery | null {
  const { document, selection } = state
  if (!selection) return null
  const range = getSelectionRange(document, selection)
  if (!range.isCollapsed) return null
  const block = document.blocks[getBlockIndex(document, range.from.blockId)]
  if (!block || !isPlainTextBlock(block)) return null
  const to = range.from.offset
  const query = SLASH_PATTERN.exec(getBlockText(block).slice(0, to))?.[1]
  if (query === undefined) return null
  return { blockId: block.id, from: to - query.length - 1, to, query }
}

/** How well a command answers a query: lower is better, null is not at all. */
function getCommandRank(command: EditorCommand, query: string) {
  const label = command.label.toLowerCase()
  if (label.startsWith(query)) return 0
  if (label.split(" ").some((word) => word.startsWith(query))) return 1
  const isKeyword = command.keywords?.some((word) => word.startsWith(query))
  return isKeyword ? 2 : null
}

/** What the "/" menu offers: every block type, then what can be inserted. */
function getSlashCommands(
  kit: EditorKitRuntime,
  query: string
): readonly EditorCommand[] {
  const commands = [
    ...new Set([
      ...kit.getCommandsFor("block-type"),
      ...kit.getCommandsFor("insert"),
    ]),
  ]
  const text = query.trim().toLowerCase()
  if (text === "") return commands
  return commands
    .flatMap((command) => {
      const rank = getCommandRank(command, text)
      return rank === null ? [] : [{ command, rank }]
    })
    .sort((a, b) => a.rank - b.rank)
    .map(({ command }) => command)
}

/** Takes the typed "/…" out and runs the command, as one undo step. */
function runSlashCommand(
  state: EditorState,
  { blockId, from, to }: EditorSlashQuery,
  commandId: string,
  context: EditorCommandContext & { kit: EditorKitRuntime }
): EditorState | null {
  const command = context.kit.getCommand(commandId)
  if (!command) return null
  const start = { blockId, offset: from }
  const cleared = applyTransaction(state, {
    operations: [replaceRange(start, { blockId, offset: to })],
    selectionBefore: state.selection,
    selectionAfter: createSelection(start),
    origin: "command",
    time: context.now ?? 0,
  })
  const next = command.run(cleared, context)
  const clearing = cleared.history.undo.at(-1)
  const running = next?.history.undo.at(-1)
  if (!next || !clearing || !running || running === clearing) {
    return next ?? cleared
  }
  const step = {
    transaction: {
      ...running.transaction,
      operations: [
        ...clearing.transaction.operations,
        ...running.transaction.operations,
      ],
      selectionBefore: state.selection,
    },
    inverse: [...running.inverse, ...clearing.inverse],
    group: null,
  }
  return {
    ...next,
    history: { undo: [...next.history.undo.slice(0, -2), step], redo: [] },
  }
}

export {
  canMoveBlock,
  duplicateBlock,
  getBlockDropIndices,
  getBlockGroup,
  getSlashCommands,
  getSlashQuery,
  insertBlockBelow,
  moveBlock,
  moveBlockBy,
  removeBlock,
  runSlashCommand,
}
export type { EditorBlockContext, EditorBlockGroup, EditorSlashQuery }
