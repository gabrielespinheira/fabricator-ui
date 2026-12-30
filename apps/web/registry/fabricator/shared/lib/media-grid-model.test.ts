import { describe, expect, it } from "vitest"

import { getAttachmentKind } from "./attachment-model"
import { MEDIA_GRID_LABELS } from "./media-grid-labels"
import {
  getMediaGridCount,
  getMediaGridFile,
  getMediaGridRatio,
} from "./media-grid-model"

describe("getMediaGridCount", () => {
  it("shows every picture up to four", () => {
    expect(getMediaGridCount(0)).toEqual({ shown: 0, more: 0 })
    expect(getMediaGridCount(3)).toEqual({ shown: 3, more: 0 })
    expect(getMediaGridCount(4)).toEqual({ shown: 4, more: 0 })
  })

  it("counts the rest on the last tile", () => {
    expect(getMediaGridCount(9)).toEqual({ shown: 4, more: 5 })
    expect(getMediaGridCount(9, 2)).toEqual({ shown: 2, more: 7 })
  })

  it("keeps a wild limit between one and four", () => {
    expect(getMediaGridCount(9, 0).shown).toBe(1)
    expect(getMediaGridCount(9, 12).shown).toBe(4)
    expect(getMediaGridCount(9, Number.NaN).shown).toBe(1)
  })
})

describe("getMediaGridFile", () => {
  it("takes a photo whose address has no extension as a picture", () => {
    const file = { name: "Sunset", src: "https://example.com/photo-15?w=640" }
    expect(getAttachmentKind(getMediaGridFile(file))).toBe("image")
  })

  it("leaves a file that says what it is", () => {
    const video = { name: "Sintel", src: "/media/sintel.mp4" }
    expect(getMediaGridFile(video)).toBe(video)
    const typed = { name: "Clip", src: "/clip", type: "video/mp4" }
    expect(getMediaGridFile(typed)).toBe(typed)
  })
})

describe("getMediaGridRatio", () => {
  it("keeps a photo's own shape", () => {
    expect(getMediaGridRatio({ width: 1500, height: 1000 })).toBe(1.5)
  })

  it("crops a panorama and a long screenshot", () => {
    expect(getMediaGridRatio({ width: 4000, height: 500 })).toBe(16 / 9)
    expect(getMediaGridRatio({ width: 400, height: 4000 })).toBe(3 / 4)
  })

  it("holds a photo's usual shape until its size is known", () => {
    expect(getMediaGridRatio({})).toBe(4 / 3)
    expect(getMediaGridRatio({ width: 0, height: 100 })).toBe(4 / 3)
  })
})

describe("MEDIA_GRID_LABELS", () => {
  it("says where a picture stands among several", () => {
    const { open } = MEDIA_GRID_LABELS
    const name = "Sunset on the pier"
    expect(open(name, { at: 1, total: 1, more: 0 })).toBe(
      "Open Sunset on the pier"
    )
    expect(open(name, { at: 2, total: 4, more: 0 })).toBe(
      "Open Sunset on the pier, 2 of 4"
    )
    expect(open(name, { at: 4, total: 9, more: 5 })).toBe(
      "Open Sunset on the pier, 4 of 9, and 5 more"
    )
  })
})
