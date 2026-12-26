import { describe, expect, it } from "vitest"

import { searchCatalog, searchEmojiCatalog } from "./search"
import type { CatalogEntry, EmojiCatalogEntry } from "./types"

const entries: CatalogEntry[] = [
  {
    name: "house",
    set: "outline",
    aliases: ["home"],
    categories: ["buildings"],
    tags: ["living"],
  },
  {
    name: "x",
    set: "outline",
    aliases: [],
    categories: ["math"],
    tags: ["close", "cancel"],
  },
  {
    name: "x",
    set: "brands",
    title: "X",
    group: "Social",
    aliases: [],
    tags: ["twitter", "social"],
    hex: "#000000",
    source: "Simple Icons",
    license: "CC0-1.0",
  },
  {
    name: "google-calendar",
    set: "brands",
    title: "Google Calendar",
    group: "Marketing & commerce",
    aliases: ["googlecalendar"],
    tags: ["gcal"],
    hex: "#4285F4",
    source: "Simple Icons",
    license: "CC0-1.0",
  },
]

describe("searchCatalog", () => {
  it("returns the whole set for an empty query", () => {
    expect(searchCatalog(entries, "", { set: "brands" })).toHaveLength(2)
  })

  it("finds a platform by its former name", () => {
    expect(searchCatalog(entries, "twitter").map((entry) => entry.set)).toEqual(
      ["brands"]
    )
  })

  it("finds by alias, ignoring case and punctuation", () => {
    expect(searchCatalog(entries, "G-Cal")[0]?.name).toBe("google-calendar")
    expect(searchCatalog(entries, "Home")[0]?.name).toBe("house")
  })

  it("keeps to one set when asked", () => {
    expect(searchCatalog(entries, "x", { set: "outline" })).toHaveLength(1)
  })
})

describe("searchEmojiCatalog", () => {
  const emojis: EmojiCatalogEntry[] = [
    {
      name: "thumbs-up",
      set: "emoji",
      emoji: "👍",
      title: "thumbs up",
      group: "People & Body",
      tags: ["like", "yes", "red"],
    },
    {
      name: "red-heart",
      set: "emoji",
      emoji: "❤️",
      title: "red heart",
      group: "Smileys & Emotion",
      tags: ["love"],
    },
  ]
  const find = (query: string) =>
    searchEmojiCatalog(emojis, query).map((entry) => entry.name)

  it.each([
    ["the character", "👍", ["thumbs-up"]],
    ["a skin tone", "👍🏽", ["thumbs-up"]],
    ["the character without its variation selector", "❤", ["red-heart"]],
    ["name", "Thumbs up", ["thumbs-up"]],
    ["names before keywords", "red", ["red-heart", "thumbs-up"]],
    ["a later word of the name", "up", ["thumbs-up"]],
    ["nothing for the middle of a word", "humb", []],
    ["keyword", "love", ["red-heart"]],
    ["an accented word", "lové", ["red-heart"]],
    ["a word of the group", "people", ["thumbs-up"]],
    ["nothing for part of a group's word", "smile", []],
    ["nothing for another character", "🚀", []],
    ["everything for an empty query", " ", ["thumbs-up", "red-heart"]],
  ])("finds %s", (_, query, names) => {
    expect(find(query)).toEqual(names)
  })
})
