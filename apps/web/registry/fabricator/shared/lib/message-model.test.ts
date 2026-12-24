import { describe, expect, it } from "vitest"

import {
  getMessageTextSegments,
  hasMoreLines,
  isMessageTextClipped,
  MESSAGE_TEXT_MAX_LINES,
} from "./message-model"

describe("getMessageTextSegments", () => {
  it("keeps plain text whole without sigils", () => {
    expect(getMessageTextSegments({ text: "Fix @a.ts" })).toEqual([
      { type: "text", text: "Fix @a.ts" },
    ])
  })

  it("finds mentions by sigil, as the composer tints them", () => {
    expect(
      getMessageTextSegments({
        text: "Fix @checkout.ts with /review.",
        mentions: ["@", "/"],
      })
    ).toEqual([
      { type: "text", text: "Fix " },
      {
        type: "mention",
        mention: {
          label: "@checkout.ts",
          sigil: "@",
          name: "checkout.ts",
          tone: "info",
        },
      },
      { type: "text", text: " with " },
      {
        type: "mention",
        mention: {
          label: "/review",
          sigil: "/",
          name: "review",
          tone: "skill",
        },
      },
      { type: "text", text: "." },
    ])
  })

  it("leaves names the predicate doesn't know as text", () => {
    expect(
      getMessageTextSegments({
        text: "Ask @maya and @nobody",
        mentions: ["@"],
        isKnownMention: (mention) => mention === "@maya",
      }).map((segment) => segment.type)
    ).toEqual(["text", "mention", "text"])
  })

  it("draws Chat Input's submitted parts, and finds typed skills in their text", () => {
    expect(
      getMessageTextSegments({
        parts: [
          { type: "text", text: "Fix " },
          {
            type: "mention",
            kind: "file",
            id: "f1",
            label: "@checkout.ts",
          },
          { type: "text", text: " with /review" },
        ],
        mentions: ["/"],
      })
    ).toEqual([
      { type: "text", text: "Fix " },
      {
        type: "mention",
        mention: {
          label: "@checkout.ts",
          sigil: "@",
          name: "checkout.ts",
          kind: "file",
          id: "f1",
          tone: "info",
        },
      },
      { type: "text", text: " with " },
      {
        type: "mention",
        mention: {
          label: "/review",
          sigil: "/",
          name: "review",
          tone: "skill",
        },
      },
    ])
  })

  it("tints a mention part without a sigil by its kind", () => {
    const [segment] = getMessageTextSegments({
      parts: [{ type: "mention", kind: "skill", id: "s1", label: "review" }],
    })
    expect(segment).toEqual({
      type: "mention",
      mention: {
        label: "review",
        name: "review",
        kind: "skill",
        id: "s1",
        tone: "skill",
      },
    })
  })

  it("joins neighbouring text so the text reads as one run", () => {
    expect(
      getMessageTextSegments({
        parts: [
          { type: "text", text: "a " },
          { type: "text", text: "b" },
        ],
      })
    ).toEqual([{ type: "text", text: "a b" }])
  })
})

describe("hasMoreLines", () => {
  const log = (lines: number) =>
    getMessageTextSegments({ text: Array(lines).fill("ok").join("\n") })

  it("counts the text's own line breaks", () => {
    expect(hasMoreLines(log(12), 12)).toBe(false)
    expect(hasMoreLines(log(13), 12)).toBe(true)
  })

  it("ignores blank lines at the end, which aren't worth unfolding", () => {
    expect(
      hasMoreLines([{ type: "text", text: `ok${"\n".repeat(20)}` }], 12)
    ).toBe(false)
  })
})

describe("isMessageTextClipped", () => {
  it("folds only text taller than the clamp", () => {
    expect(isMessageTextClipped(480, 288)).toBe(true)
    expect(isMessageTextClipped(288, 288)).toBe(false)
    expect(isMessageTextClipped(120, 120)).toBe(false)
  })

  it("ignores subpixel rounding", () => {
    expect(isMessageTextClipped(288.6, 288)).toBe(false)
  })

  it("folds past a dozen lines by default", () => {
    expect(MESSAGE_TEXT_MAX_LINES).toBe(12)
  })
})
