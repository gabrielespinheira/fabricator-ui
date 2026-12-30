import { describe, expect, test } from "bun:test"

import { EMOJI_DATA } from "./emoji-data"
import {
  addRecentEmoji,
  applySkinTone,
  findEmoji,
  getEmojiAt,
  getEmojiRows,
  getEmojiSections,
  moveEmoji,
  parseEmojiData,
  searchEmojis,
} from "./emoji-model"

const groups = parseEmojiData(EMOJI_DATA)
const getEmoji = (emoji: string) => findEmoji(groups, emoji)

const tone = (emoji: string, value: Parameters<typeof applySkinTone>[1]) =>
  applySkinTone(getEmoji(emoji)!, value)

describe("the emoji", () => {
  test("cover Unicode 17 in the keyboard's nine groups", () => {
    expect(groups.map(({ id }) => id)).toEqual([
      "smileys",
      "people",
      "nature",
      "food",
      "travel",
      "activities",
      "objects",
      "symbols",
      "flags",
    ])
    const emojis = groups.flatMap((group) => group.emojis)
    expect(emojis).toHaveLength(1914)
    expect(new Set(emojis.map(({ emoji }) => emoji)).size).toBe(1914)
    expect(emojis.every(({ emoji, name }) => emoji && name)).toBe(true)
  })

  test("are found by character, with or without a tone or selector", () => {
    expect(getEmoji("❤")?.name).toBe("red heart")
    expect(getEmoji("❤️")?.name).toBe("red heart")
    expect(getEmoji("👍🏽")?.name).toBe("thumbs up")
    expect(getEmoji("a")).toBeUndefined()
  })
})

describe("applySkinTone", () => {
  test("tones a person and leaves a thing alone", () => {
    expect(tone("👍", "medium")).toBe("👍🏽")
    expect(tone("👍", "default")).toBe("👍")
    expect(tone("🚀", "medium")).toBe("🚀")
  })

  test("takes the variation selector's place", () => {
    expect(tone("✌️", "dark")).toBe("✌🏿")
    expect(tone("🕵️‍♂️", "light")).toBe("🕵🏻‍♂️")
  })

  test("tones both people, not the hands between them", () => {
    expect(tone("🧑‍🤝‍🧑", "medium")).toBe("🧑🏽‍🤝‍🧑🏽")
  })

  test("leaves the job a person holds alone", () => {
    expect(tone("👩‍⚕️", "medium")).toBe("👩🏽‍⚕️")
    expect(tone("👩‍💻", "dark")).toBe("👩🏿‍💻")
  })

  test("has no tone for a family", () => {
    expect(tone("👨‍👩‍👦", "medium")).toBe("👨‍👩‍👦")
  })
})

describe("searchEmojis", () => {
  const find = (query: string) =>
    searchEmojis(groups, query).map(({ emoji }) => emoji)

  test("puts names before keywords", () => {
    const found = searchEmojis(groups, "rocket")
    expect(found[0]?.emoji).toBe("🚀")
  })

  test("reads what people type between colons", () => {
    expect(find(":thumbsup:")).toContain("👍")
    expect(find("thumbs up")).toContain("👍")
  })

  test("matches the start of a word only", () => {
    expect(
      searchEmojis(groups, "cat").every(({ name }) => name !== "located")
    ).toBe(true)
    expect(find("cat")).toContain("🐈")
  })

  test("finds the emoji itself", () => {
    expect(find("👍🏿")).toEqual(["👍"])
  })

  test("finds nothing for punctuation or nonsense", () => {
    expect(find("!!!")).toEqual([])
    expect(find("zzqx")).toEqual([])
  })
})

describe("getEmojiSections", () => {
  test("starts with what was used lately, each once", () => {
    const [first] = getEmojiSections(groups, {
      recent: ["👍🏽", "🎉", "👍", "?"],
    })
    expect(first?.label).toBe("Recent")
    expect(first?.emojis.map(({ emoji }) => emoji)).toEqual(["👍", "🎉"])
  })

  test("lists only the matches while searching", () => {
    const sections = getEmojiSections(groups, {
      query: "rocket",
      recent: ["🎉"],
    })
    expect(sections.map(({ id }) => id)).toEqual(["results"])
    expect(getEmojiSections(groups, { query: "zzqx" })).toEqual([])
  })
})

describe("the grid", () => {
  const entry = (emoji: string) => ({
    emoji,
    name: emoji,
    keywords: [],
    hasSkinTones: false,
  })
  // label, [a b c], [d e], label, [f]
  const rows = getEmojiRows(
    [
      { id: "recent", label: "Recent", emojis: [..."abcde"].map(entry) },
      { id: "food", label: "Food", emojis: [entry("f")] },
    ],
    3
  )
  const go = (from: string, key: string) => {
    for (const [row, item] of rows.entries()) {
      if (item.type === "label") continue
      const column = item.emojis.findIndex(({ emoji }) => emoji === from)
      if (column >= 0) {
        return getEmojiAt(rows, moveEmoji(rows, { row, column }, key))?.emoji
      }
    }
  }

  test("starts on the first emoji", () => {
    expect(
      getEmojiAt(rows, moveEmoji(rows, undefined, "ArrowDown"))?.emoji
    ).toBe("a")
  })

  test("reads on from one row and group to the next", () => {
    expect(go("c", "ArrowRight")).toBe("d")
    expect(go("e", "ArrowRight")).toBe("f")
    expect(go("f", "ArrowLeft")).toBe("e")
  })

  test("keeps the column, or takes a shorter row's end", () => {
    expect(go("a", "ArrowDown")).toBe("d")
    expect(go("c", "ArrowDown")).toBe("e")
    expect(go("e", "ArrowDown")).toBe("f")
    expect(go("f", "ArrowUp")).toBe("d")
  })

  test("stays put at either end", () => {
    expect(go("a", "ArrowUp")).toBe("a")
    expect(go("a", "ArrowLeft")).toBe("a")
    expect(go("f", "ArrowDown")).toBe("f")
    expect(go("f", "ArrowRight")).toBe("f")
  })
})

test("addRecentEmoji keeps the newest first, once, up to the limit", () => {
  expect(addRecentEmoji(["🎉", "👍"], "👍🏽", 2)).toEqual(["👍🏽", "🎉"])
  expect(addRecentEmoji(["🎉", "👍"], "🚀", 2)).toEqual(["🚀", "🎉"])
})
