import { createElement, type ReactElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"

import {
  Emoji,
  FirstPlaceMedalEmoji,
  FlagBrazilEmoji,
  RedHeartEmoji,
  ThumbsUpEmoji,
} from "./emoji"
import * as entry from "./emoji"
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
    const svg = render(createElement(Emoji, { data: emojiData }))
    expect(svg).toMatch(/<g transform="matrix\([^"]+\)"><path [^>]*><\/path>/)
    expect(svg.match(/<g/g)).toHaveLength(svg.match(/<\/g>/g)!.length)
  })
})
