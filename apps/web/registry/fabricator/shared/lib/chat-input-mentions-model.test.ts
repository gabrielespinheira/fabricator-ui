import { describe, expect, it } from "vitest"

import {
  type ChatInputMention,
  findChatInputMentionAt,
  getChatInputFolder,
  getChatInputPartsText,
  parseChatInputParts,
  removeChatInputMentionCut,
  serializeChatInputParts,
  snapChatInputCaret,
  splitChatInputParts,
} from "./chat-input-mentions-model"

const file: ChatInputMention = {
  label: "@checkout.ts",
  kind: "file",
  id: "src/payments/checkout.ts",
}
const person: ChatInputMention = {
  label: "@Maya Okafor",
  kind: "person",
  id: "maya",
}
const mentions = [file, person]

describe("splitChatInputParts", () => {
  it("splits a draft into text and the mentions picked into it", () => {
    expect(
      splitChatInputParts(
        "Why did @checkout.ts fail? Ask @Maya Okafor",
        mentions
      )
    ).toEqual([
      { type: "text", text: "Why did " },
      {
        type: "mention",
        kind: "file",
        id: "src/payments/checkout.ts",
        label: "@checkout.ts",
        start: 8,
        end: 20,
      },
      { type: "text", text: " fail? Ask " },
      {
        type: "mention",
        kind: "person",
        id: "maya",
        label: "@Maya Okafor",
        start: 31,
        end: 43,
      },
    ])
  })

  it("leaves a label inside a longer word as text", () => {
    expect(splitChatInputParts("@checkout.tsx", mentions)).toEqual([
      { type: "text", text: "@checkout.tsx" },
    ])
    expect(splitChatInputParts("a@checkout.ts", mentions)).toEqual([
      { type: "text", text: "a@checkout.ts" },
    ])
  })

  it("prefers the longest label where two start at once", () => {
    const short = { label: "@Maya", kind: "person", id: "other" }
    const parts = splitChatInputParts("@Maya Okafor", [short, person])
    expect(parts).toEqual([
      expect.objectContaining({ type: "mention", id: "maya" }),
    ])
  })

  it("is one text part without mentions", () => {
    expect(splitChatInputParts("hello", [])).toEqual([
      { type: "text", text: "hello" },
    ])
    expect(splitChatInputParts("", mentions)).toEqual([])
  })
})

describe("findChatInputMentionAt", () => {
  const text = "see @checkout.ts now"

  it("finds the mention ending at the caret, for Backspace", () => {
    expect(findChatInputMentionAt(text, 16, mentions, "backward")).toEqual(
      expect.objectContaining({ start: 4, end: 16 })
    )
    expect(findChatInputMentionAt(text, 17, mentions, "backward")).toBeNull()
  })

  it("finds the mention starting at the caret, for Delete", () => {
    expect(findChatInputMentionAt(text, 4, mentions, "forward")).toEqual(
      expect.objectContaining({ start: 4, end: 16 })
    )
    expect(findChatInputMentionAt(text, 3, mentions, "forward")).toBeNull()
  })
})

describe("snapChatInputCaret", () => {
  const text = "see @checkout.ts now"

  it("moves a caret inside a mention to the edge it was heading for", () => {
    expect(snapChatInputCaret(text, 5, 4, mentions)).toBe(16)
    expect(snapChatInputCaret(text, 15, 16, mentions)).toBe(4)
  })

  it("leaves a caret outside mentions or on an edge alone", () => {
    expect(snapChatInputCaret(text, 2, 1, mentions)).toBe(2)
    expect(snapChatInputCaret(text, 16, 17, mentions)).toBe(16)
  })
})

describe("removeChatInputMentionCut", () => {
  it("takes the rest of a mention a deletion cut into", () => {
    expect(
      removeChatInputMentionCut(
        "see @checkout.ts now",
        "see @checkout.t now",
        mentions
      )
    ).toEqual({ text: "see  now", caret: 4 })
  })

  it("leaves other edits alone", () => {
    expect(
      removeChatInputMentionCut(
        "see @checkout.ts now",
        "see @checkout.ts no",
        mentions
      )
    ).toBeNull()
    expect(
      removeChatInputMentionCut(
        "see @checkout.ts now",
        "see @checkout.ts nowx",
        mentions
      )
    ).toBeNull()
  })
})

describe("getChatInputFolder", () => {
  type Entry = { value: string; items?: readonly Entry[] }
  const tree: Entry[] = [
    {
      value: "src",
      items: [{ value: "payments", items: [{ value: "checkout.ts" }] }],
    },
    { value: "README.md" },
  ]

  it("returns the items at a path and its label", () => {
    expect(getChatInputFolder(tree, [])).toEqual({ label: null, items: tree })
    const payments = getChatInputFolder(tree, ["src", "payments"])
    expect(payments.label).toBe("src/payments/")
    expect(payments.items.map((item) => item.value)).toEqual(["checkout.ts"])
  })

  it("stops at the deepest folder the path still names", () => {
    expect(getChatInputFolder(tree, ["src", "gone"]).label).toBe("src/")
  })
})

describe("a stored draft", () => {
  const mentions: ChatInputMention[] = [
    file,
    person,
    { label: "@a[1](x)\\", kind: "doc set", id: "notes/(draft) 1%.md" },
  ]

  it.each([
    "",
    "Fix @checkout.ts for @Maya Okafor, please",
    "[[@checkout.ts] \\@checkout.ts",
    "See @a[1](x)\\ and [@checkout.ts](mention:file/1)",
    "Typed ](mention: and ]\\\\(mention: stay",
    "Two\nlines and @checkout.ts",
  ])("comes back as it was: %s", (text) => {
    const parts = splitChatInputParts(text, mentions)
    const back = parseChatInputParts(serializeChatInputParts(parts))
    expect(back).toEqual(parts)
    expect(getChatInputPartsText(back)).toBe(text)
  })

  it("reads as a link", () => {
    expect(
      serializeChatInputParts(splitChatInputParts("Fix @checkout.ts", mentions))
    ).toBe("Fix [@checkout.ts](mention:file/src%2Fpayments%2Fcheckout.ts)")
  })

  it("leaves a link it didn't write alone", () => {
    const text = "[a](mention:file/%E0%A4%A)"
    expect(getChatInputPartsText(parseChatInputParts(text))).toBe(text)
  })
})
