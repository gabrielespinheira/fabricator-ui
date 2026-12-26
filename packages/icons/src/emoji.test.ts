import { createElement, type ReactElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { prerender } from "react-dom/static"
import { describe, expect, it } from "vitest"

import { emojiCatalog, searchEmojis } from "./catalog"
import {
  createEmoji,
  Emoji,
  FirstPlaceMedalEmoji,
  FlagBrazilEmoji,
  RedHeartEmoji,
  ThumbsUpEmoji,
} from "./emoji"
import * as entry from "./emoji"
import {
  EMOJI_CHUNK_SIZE,
  emojiCharacters,
  emojiChunks,
} from "./generated/emoji-lookup"
import { emojiData } from "./generated/emoji/rolling-on-the-floor-laughing"

const render = (element: ReactElement) => renderToStaticMarkup(element)

describe("emoji entry", () => {
  it("exports every emoji under one suffixed name", () => {
    const names = Object.keys(entry).filter(
      (name) => name.endsWith("Emoji") && !/^(create)?Emoji$/.test(name)
    )
    expect(names).toHaveLength(1914)
    expect(FirstPlaceMedalEmoji.displayName).toBe("FirstPlaceMedalEmoji")
  })
})

describe("emoji catalog", () => {
  it("lists what `Emoji` draws, in the same order", () => {
    expect(
      emojiCatalog.map(({ emoji }) => emoji.replaceAll("\uFE0F", "")).join(" ")
    ).toBe(emojiCharacters)
  })

  it("finds an emoji by a word its name doesn't have", () => {
    const names = searchEmojis("lol").map(({ name }) => name)
    expect(names).toContain("face-with-tears-of-joy")
  })
})

describe("emoji rendering", () => {
  it("reads as its Unicode name until it is labelled or hidden", () => {
    expect(render(createElement(ThumbsUpEmoji))).toContain(
      'role="img" aria-label="thumbs up"'
    )
    const labelled = render(
      createElement(FlagBrazilEmoji, { "aria-label": "Brazil" })
    )
    expect(labelled).toContain('aria-label="Brazil"')
    expect(labelled).not.toContain("flag: Brazil")
    const hidden = render(createElement(RedHeartEmoji, { "aria-hidden": true }))
    expect(hidden).toContain('aria-hidden="true"')
    expect(hidden).not.toContain("aria-label")
  })

  it("takes a size and merges classes", () => {
    const svg = render(
      createElement(ThumbsUpEmoji, { size: 16, className: "shrink-0" })
    )
    expect(svg).toContain('width="16" height="16" viewBox="0 0 24 24"')
    expect(svg).toContain('class="fab-emoji fab-emoji-thumbs-up shrink-0"')
  })

  it("keeps grouped shapes inside their transform", () => {
    const svg = render(createElement(createEmoji(emojiData)))
    expect(svg).toMatch(/<g transform="matrix\([^"]+\)"><path [^>]*><\/path>/)
    expect(svg.match(/<g/g)).toHaveLength(svg.match(/<\/g>/g)!.length)
  })
})

describe("Emoji", () => {
  // Waits for the drawing, as a streamed or prerendered page does.
  const draw = async (props: Parameters<typeof Emoji>[0]) => {
    const { prelude } = await prerender(createElement(Emoji, props))
    return new Response(prelude).text()
  }

  it("lists every drawing at its character's index", async () => {
    const chunks = await Promise.all(emojiChunks.map((load) => load()))
    const drawings = chunks.flatMap((chunk) => chunk.default)
    const characters = emojiCharacters.split(" ")
    expect(drawings).toHaveLength(1914)
    expect(characters).toHaveLength(1914)
    expect(chunks[0]!.default).toHaveLength(EMOJI_CHUNK_SIZE)
    expect(drawings[characters.indexOf("👍")]).toBe(ThumbsUpEmoji)
    expect(drawings[characters.indexOf("🇧🇷")]).toBe(FlagBrazilEmoji)
  })

  it("draws a character as its named component does", async () => {
    const props = { size: 16, className: "shrink-0", "aria-label": "Liked" }
    expect(await draw({ emoji: "👍", ...props })).toContain(
      render(createElement(ThumbsUpEmoji, props))
    )
    const heart = render(createElement(RedHeartEmoji))
    expect(await draw({ emoji: "❤️" })).toContain(heart)
    expect(await draw({ emoji: "❤" })).toContain(heart)
  })

  it("holds the space, labelled, until the drawing loads", () => {
    const html = render(createElement(Emoji, { emoji: "🦩", size: 16 }))
    expect(html).toContain('width="16" height="16"')
    expect(html).toContain('role="img" aria-label="🦩"')
  })

  it("shows a character it has no drawing for in the same box", async () => {
    const html = await draw({ emoji: "👍🏽", size: 16 })
    expect(html).toContain('width="16" height="16" viewBox="0 0 24 24"')
    expect(html).toContain('aria-label="👍🏽"')
    expect(html).toMatch(/<text [^>]*>👍🏽<\/text>/)
  })
})
