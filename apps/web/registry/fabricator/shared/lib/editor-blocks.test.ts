import { beforeEach, describe, expect, it } from "vitest"

import {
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
} from "./editor-blocks"
import { resolveKits, starterKit } from "./editor-kit"
import { type EditorPosition, getBlockText } from "./editor-model"
import {
  createEditorState,
  type EditorState,
  redo,
  undo,
} from "./editor-transaction"
import { parseMarkdown } from "./markdown-parse"
import { serializeMarkdown } from "./markdown-serialize"

const kit = resolveKits([starterKit])

let counter = 0
const createId = () => `n${(counter += 1)}`

beforeEach(() => {
  counter = 0
})

/** A state whose block ids are b0, b1, … in document order. */
function read(markdown: string, caret?: EditorPosition): EditorState {
  const document = parseMarkdown(markdown)
  return createEditorState(
    {
      ...document,
      blocks: document.blocks.map((block, index) => ({
        ...block,
        id: `b${index}`,
      })),
    },
    caret ? { anchor: caret, focus: caret } : null
  )
}

const write = (state: EditorState | null) =>
  state ? serializeMarkdown(state.document) : null

function must(state: EditorState | null) {
  if (!state) throw new Error("Expected the state to change.")
  return state
}

const LIST = "# Title\n\n- a\n  - a1\n  - a2\n- b\n\nEnd\n"

describe("getBlockGroup", () => {
  it("takes a block with everything nested under it", () => {
    const { document } = read(LIST)
    expect(getBlockGroup(document, "b1")).toEqual({ start: 1, end: 4 })
    expect(getBlockGroup(document, "b2")).toEqual({ start: 2, end: 3 })
    expect(getBlockGroup(document, "b0")).toEqual({ start: 0, end: 1 })
    expect(getBlockGroup(document, "missing")).toBeNull()
  })
})

describe("getBlockDropIndices", () => {
  it("never offers a place inside the block or between an item and its children", () => {
    const { document } = read(LIST)
    expect(getBlockDropIndices(document, "b0")).toEqual([0, 1, 4, 5, 6])
    expect(getBlockDropIndices(document, "b1")).toEqual([0, 1, 4, 5, 6])
    // A nested item can also go among its siblings.
    expect(getBlockDropIndices(document, "b3")).toEqual([0, 1, 2, 3, 4, 5, 6])
  })
})

describe("moveBlock", () => {
  it("moves the children with their item", () => {
    expect(write(moveBlock(read(LIST), "b1", 0))).toBe(
      "- a\n  - a1\n  - a2\n\n# Title\n\n- b\n\nEnd\n"
    )
    expect(write(moveBlock(read(LIST), "b1", 6))).toBe(
      "# Title\n\n- b\n\nEnd\n\n- a\n  - a1\n  - a2\n"
    )
  })

  it("keeps separators right at both ends of the document", () => {
    const text = "One\n\n\n\nTwo\n\nThree\n"
    expect(write(moveBlock(read(text), "b0", 3))).toBe("Two\n\nThree\n\nOne\n")
    // Two still follows One, so the blank lines between them stay as written.
    expect(write(moveBlock(read(text), "b2", 0))).toBe(
      "Three\n\nOne\n\n\n\nTwo\n"
    )
  })

  it("numbers an ordered list again", () => {
    expect(write(moveBlock(read("1. a\n2. b\n3. c\n"), "b2", 0))).toBe(
      "1. c\n2. a\n3. b\n"
    )
    // A list written 1. 1. 1. stays that way.
    expect(write(moveBlock(read("1. a\n1. b\n"), "b1", 0))).toBe("1. b\n1. a\n")
  })

  it("writes back what a move and its undo leave, byte for byte", () => {
    const text = "Setext\n===\n\n* a\n\n\n  more\n* b\n\n> q\nlazy\n"
    const moved = must(moveBlock(read(text), "b1", 5))
    expect(write(undo(moved))).toBe(text)
    expect(write(redo(undo(moved)))).toBe(write(moved))
  })

  it("reads back as the document it wrote", () => {
    const text =
      "1. a\n   - x\n\n   more\n2. b\n\n```ts\ncode\n```\n\n---\n\nEnd\n"
    const { document } = read(text)
    for (const block of document.blocks) {
      for (const index of getBlockDropIndices(document, block.id)) {
        const moved = moveBlock(read(text), block.id, index)
        if (!moved) continue
        const parsed = parseMarkdown(serializeMarkdown(moved.document))
        const shape = (blocks: typeof parsed.blocks) =>
          blocks.map((item) => [item.type, item.indent, getBlockText(item)])
        expect(shape(parsed.blocks)).toEqual(shape(moved.document.blocks))
      }
    }
  })

  it("does nothing where the block already is or can't go", () => {
    expect(moveBlock(read(LIST), "b1", 1)).toBeNull()
    expect(moveBlock(read(LIST), "b1", 4)).toBeNull()
    expect(moveBlock(read(LIST), "b1", 2)).toBeNull()
    expect(moveBlock(read(LIST), "missing", 0)).toBeNull()
  })

  it("keeps the caret on its text", () => {
    const caret = { blockId: "b5", offset: 2 }
    expect(
      must(moveBlock(read(LIST, caret), "b5", 0)).selection?.focus
    ).toEqual(caret)
  })
})

describe("moveBlockBy", () => {
  it("steps over a sibling and its children", () => {
    expect(write(moveBlockBy(read(LIST), "b4", -1))).toBe(
      "# Title\n\n- b\n- a\n  - a1\n  - a2\n\nEnd\n"
    )
    expect(write(moveBlockBy(read(LIST), "b0", 1))).toBe(
      "- a\n  - a1\n  - a2\n\n# Title\n\n- b\n\nEnd\n"
    )
  })

  it("stops at the ends", () => {
    const { document } = read(LIST)
    expect(moveBlockBy(read(LIST), "b0", -1)).toBeNull()
    expect(moveBlockBy(read(LIST), "b5", 1)).toBeNull()
    expect(canMoveBlock(document, "b0", -1)).toBe(false)
    expect(canMoveBlock(document, "b0", 1)).toBe(true)
  })
})

describe("duplicate, insert and remove", () => {
  it("duplicates a block with its children under new ids", () => {
    const next = must(duplicateBlock(read(LIST), "b1", { createId }))
    expect(write(next)).toBe(
      "# Title\n\n- a\n  - a1\n  - a2\n- a\n  - a1\n  - a2\n- b\n\nEnd\n"
    )
    expect(new Set(next.document.blocks.map((block) => block.id)).size).toBe(9)
    expect(write(undo(next))).toBe(LIST)
  })

  it("adds an empty block below, past the children, ready to type in", () => {
    const next = must(
      insertBlockBelow(read(LIST), "b0", { createId, text: "/" })
    )
    expect(write(next)).toContain("# Title\n\n/\n\n- a")
    expect(next.selection?.focus).toEqual({ blockId: "n1", offset: 1 })
  })

  it("removes a block with its children and puts the caret beside it", () => {
    const next = must(removeBlock(read(LIST), "b1"))
    expect(write(next)).toBe("# Title\n\n- b\n\nEnd\n")
    expect(next.selection?.focus).toEqual({ blockId: "b4", offset: 0 })
    expect(write(removeBlock(read("One\n\nTwo\n"), "b0"))).toBe("Two\n")
    expect(must(removeBlock(read("One\n"), "b0")).document.blocks).toHaveLength(
      1
    )
  })
})

describe("getSlashQuery", () => {
  const query = (text: string, offset = text.length) => {
    const state = read("x\n")
    const [first] = state.document.blocks
    if (!first) throw new Error("No block.")
    return getSlashQuery({
      ...state,
      document: {
        ...state.document,
        blocks: [{ ...first, content: [{ text }] }],
      },
      selection: {
        anchor: { blockId: "b0", offset },
        focus: { blockId: "b0", offset },
      },
    })
  }

  it("reads what follows a slash at the start or after a space", () => {
    expect(query("/")).toEqual({ blockId: "b0", from: 0, to: 1, query: "" })
    expect(query("/head")?.query).toBe("head")
    expect(query("Text /to do")?.query).toBe("to do")
    expect(query("Text /he", 6)?.query).toBe("")
  })

  it("leaves paths, dates and finished words alone", () => {
    expect(query("and/or")).toBeNull()
    expect(query("/usr/bin")).toBeNull()
    expect(query("//")).toBeNull()
    expect(query("/ text")).toBeNull()
  })

  it("stays out of code and selections", () => {
    const code = read("```\n/a\n```\n", { blockId: "b0", offset: 2 })
    expect(getSlashQuery(code)).toBeNull()
    const selected = read("/head\n")
    expect(
      getSlashQuery({
        ...selected,
        selection: {
          anchor: { blockId: "b0", offset: 0 },
          focus: { blockId: "b0", offset: 5 },
        },
      })
    ).toBeNull()
  })
})

describe("getSlashCommands", () => {
  const ids = (query: string) =>
    getSlashCommands(kit, query).map((command) => command.id)

  it("lists every block once", () => {
    const all = ids("")
    expect(all[0]).toBe("paragraph")
    expect(all).toContain("callout")
    expect(all).toContain("table")
    expect(new Set(all).size).toBe(all.length)
  })

  it("finds names, their words and keywords, best match first", () => {
    expect(ids("head")[0]).toBe("heading-1")
    expect(ids("h2")[0]).toBe("heading-2")
    expect(ids("todo")).toEqual(["task"])
    expect(ids("list")).toEqual(["bulleted", "numbered", "task"])
    expect(ids("zzz")).toEqual([])
  })
})

describe("runSlashCommand", () => {
  it("swaps the typed text for the block in one undo step", () => {
    const state = read("/head\n", { blockId: "b0", offset: 5 })
    const query = getSlashQuery(state)
    if (!query) throw new Error("Expected a query.")
    const next = must(runSlashCommand(state, query, "heading-2", { kit }))
    expect(write(next)).toBe("##\n")
    expect(write(undo(next))).toBe("/head\n")
    expect(write(redo(undo(next)))).toBe("##\n")
  })

  it("clears the text when the block is already that type", () => {
    const state = read("Hi /text\n", { blockId: "b0", offset: 8 })
    const query = getSlashQuery(state)
    if (!query) throw new Error("Expected a query.")
    const next = must(runSlashCommand(state, query, "paragraph", { kit }))
    expect(next.document.blocks[0]?.type).toBe("paragraph")
    expect(getBlockText(next.document.blocks[0]!)).toBe("Hi ")
  })
})
