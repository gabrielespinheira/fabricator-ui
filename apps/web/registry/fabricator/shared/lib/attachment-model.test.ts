import { describe, expect, it } from "vitest"

import {
  ATTACHMENT_FIT,
  ATTACHMENT_MAX_ZOOM,
  clampAttachmentView,
  describeAttachment,
  formatAttachmentPosition,
  formatAttachmentSize,
  getAttachmentDuration,
  getAttachmentFitSize,
  getAttachmentKeyAction,
  getAttachmentKind,
  getAttachmentLabel,
  getAttachmentSwipe,
  getAttachmentWheelScale,
  isAttachmentThumbnail,
  moveAttachmentIndex,
  stepAttachmentZoom,
  toggleAttachmentZoom,
  zoomAttachmentView,
} from "./attachment-model"

const stage = { width: 1000, height: 800 }
const content = { width: 800, height: 600 }

describe("getAttachmentKind", () => {
  it("reads a specific MIME type first", () => {
    expect(getAttachmentKind({ name: "a", type: "image/png" })).toBe("image")
    expect(getAttachmentKind({ name: "a", type: "image/svg+xml" })).toBe("svg")
    expect(getAttachmentKind({ name: "a", type: "video/mp4" })).toBe("video")
    expect(getAttachmentKind({ name: "a", type: "audio/mpeg" })).toBe("audio")
    expect(getAttachmentKind({ name: "a", type: "application/pdf" })).toBe(
      "pdf"
    )
  })

  it("falls back to the extension, ignoring case and a query string", () => {
    expect(getAttachmentKind({ name: "Cover.JPG" })).toBe("image")
    expect(getAttachmentKind({ name: "logo.svg" })).toBe("svg")
    expect(getAttachmentKind({ name: "clip.webm" })).toBe("video")
    expect(getAttachmentKind({ name: "memo.m4a" })).toBe("audio")
    expect(getAttachmentKind({ name: "brief.pdf" })).toBe("pdf")
    expect(
      getAttachmentKind({ name: "upload", src: "https://x.test/a.png?w=300" })
    ).toBe("image")
  })

  it("treats an unknown or missing type as a file", () => {
    expect(getAttachmentKind({ name: "notes.txt" })).toBe("file")
    expect(getAttachmentKind({ name: "" })).toBe("file")
    expect(getAttachmentKind({ name: "a", type: "application/zip" })).toBe(
      "file"
    )
  })

  it("prefers a recognised extension over a generic image type", () => {
    expect(getAttachmentKind({ name: "logo.svg", type: "image/*" })).toBe("svg")
    expect(getAttachmentKind({ name: "pasted", type: "image/*" })).toBe("image")
  })
})

describe("isAttachmentThumbnail", () => {
  it("shows images, SVGs and videos with a poster as a picture tile", () => {
    expect(isAttachmentThumbnail({ name: "a.png", src: "a.png" })).toBe(true)
    expect(isAttachmentThumbnail({ name: "a.svg", src: "a.svg" })).toBe(true)
    expect(isAttachmentThumbnail({ name: "a.mp4", src: "a.mp4" })).toBe(false)
    expect(
      isAttachmentThumbnail({ name: "a.mp4", src: "a.mp4", thumbnail: "p.jpg" })
    ).toBe(true)
    expect(isAttachmentThumbnail({ name: "a.png" })).toBe(false)
    expect(isAttachmentThumbnail({ name: "a.pdf", thumbnail: "p.jpg" })).toBe(
      true
    )
  })
})

describe("formatAttachmentSize", () => {
  it("writes bytes in decimal units, one decimal below ten", () => {
    expect(formatAttachmentSize(0)).toBe("0 B")
    expect(formatAttachmentSize(820)).toBe("820 B")
    expect(formatAttachmentSize(12_000)).toBe("12 KB")
    expect(formatAttachmentSize(940_400)).toBe("940 KB")
    expect(formatAttachmentSize(1_120_000)).toBe("1.1 MB")
    expect(formatAttachmentSize(2_000_000)).toBe("2 MB")
    expect(formatAttachmentSize(3_400_000_000)).toBe("3.4 GB")
  })

  it("leaves an unknown size out", () => {
    expect(formatAttachmentSize(undefined)).toBeUndefined()
    expect(formatAttachmentSize(-1)).toBeUndefined()
    expect(formatAttachmentSize(Number.NaN)).toBeUndefined()
  })
})

describe("describeAttachment", () => {
  it("joins the type label and the size", () => {
    expect(describeAttachment({ name: "a.pdf", size: 2_400_000 })).toBe(
      "PDF · 2.4 MB"
    )
    expect(describeAttachment({ name: "a.png" })).toBe("PNG")
    expect(describeAttachment({ name: "README" })).toBeUndefined()
    expect(
      describeAttachment({ name: "x", type: "image/jpeg", size: 1000 })
    ).toBe("JPEG · 1 KB")
  })
})

describe("getAttachmentLabel", () => {
  it("names a file with no name", () => {
    expect(getAttachmentLabel({ name: "a.png" })).toBe("a.png")
    expect(getAttachmentLabel({ name: "  " })).toBe("Pasted file")
  })
})

describe("formatAttachmentPosition", () => {
  it("counts from one", () => {
    expect(formatAttachmentPosition(1, 5)).toBe("2 of 5")
  })
})

describe("moveAttachmentIndex", () => {
  it("steps and stops at either end", () => {
    expect(moveAttachmentIndex(0, 3, "next")).toBe(1)
    expect(moveAttachmentIndex(2, 3, "next")).toBe(2)
    expect(moveAttachmentIndex(0, 3, "previous")).toBe(0)
    expect(moveAttachmentIndex(1, 3, "first")).toBe(0)
    expect(moveAttachmentIndex(1, 3, "last")).toBe(2)
    expect(moveAttachmentIndex(5, 3, "next")).toBe(2)
    expect(moveAttachmentIndex(0, 0, "next")).toBe(0)
  })
})

describe("getAttachmentKeyAction", () => {
  const key = (k: string, mods: Partial<KeyboardEvent> = {}) =>
    getAttachmentKeyAction({
      key: k,
      metaKey: false,
      ctrlKey: false,
      altKey: false,
      shiftKey: false,
      ...mods,
    })

  it("moves with the arrows, Home and End", () => {
    expect(key("ArrowLeft")).toBe("previous")
    expect(key("ArrowRight")).toBe("next")
    expect(key("Home")).toBe("first")
    expect(key("End")).toBe("last")
  })

  it("zooms with plus and minus, with or without Cmd or Ctrl, and 0 resets", () => {
    expect(key("+")).toBe("zoom-in")
    expect(key("=")).toBe("zoom-in")
    expect(key("=", { metaKey: true })).toBe("zoom-in")
    expect(key("-", { ctrlKey: true })).toBe("zoom-out")
    expect(key("_", { shiftKey: true })).toBe("zoom-out")
    expect(key("0")).toBe("reset")
    expect(key("0", { metaKey: true })).toBe("reset")
  })

  it("leaves other keys and Alt chords alone", () => {
    expect(key("a")).toBeNull()
    expect(key("ArrowLeft", { altKey: true })).toBeNull()
    expect(key("ArrowLeft", { metaKey: true })).toBeNull()
    expect(key("Escape")).toBeNull()
  })
})

describe("getAttachmentFitSize", () => {
  it("contains a large picture in the stage", () => {
    expect(getAttachmentFitSize({ width: 4000, height: 2000 }, stage)).toEqual({
      width: 1000,
      height: 500,
    })
  })

  it("never blows a small picture past its own pixels", () => {
    expect(getAttachmentFitSize({ width: 300, height: 200 }, stage)).toEqual({
      width: 300,
      height: 200,
    })
  })

  it("lets a drawing without pixels fill the stage", () => {
    expect(
      getAttachmentFitSize({ width: 100, height: 50 }, stage, {
        upscale: true,
      })
    ).toEqual({ width: 1000, height: 500 })
  })

  it("returns nothing for an empty picture or stage", () => {
    expect(getAttachmentFitSize({ width: 0, height: 0 }, stage)).toEqual({
      width: 0,
      height: 0,
    })
  })
})

describe("stepAttachmentZoom", () => {
  it("walks the stops and stays in range", () => {
    expect(stepAttachmentZoom(1, "in")).toBe(1.5)
    expect(stepAttachmentZoom(1.7, "in")).toBe(2)
    expect(stepAttachmentZoom(2, "out")).toBe(1.5)
    expect(stepAttachmentZoom(1, "out")).toBe(1)
    expect(stepAttachmentZoom(ATTACHMENT_MAX_ZOOM, "in")).toBe(
      ATTACHMENT_MAX_ZOOM
    )
  })
})

describe("clampAttachmentView", () => {
  it("keeps a fitted picture centred", () => {
    expect(
      clampAttachmentView({ scale: 1, x: 40, y: -20 }, content, stage)
    ).toEqual(ATTACHMENT_FIT)
  })

  it("stops panning where an edge would leave the stage", () => {
    // 800x600 at 2x is 1600x1200: 300 px spare each side across, 200 down.
    expect(
      clampAttachmentView({ scale: 2, x: 900, y: -900 }, content, stage)
    ).toEqual({ scale: 2, x: 300, y: -200 })
  })

  it("clamps the scale", () => {
    expect(
      clampAttachmentView({ scale: 40, x: 0, y: 0 }, content, stage).scale
    ).toBe(ATTACHMENT_MAX_ZOOM)
    expect(
      clampAttachmentView({ scale: 0.2, x: 0, y: 0 }, content, stage)
    ).toEqual(ATTACHMENT_FIT)
  })
})

describe("zoomAttachmentView", () => {
  it("keeps the point under the pointer in place", () => {
    // Zooming 2x at 100px right of centre: that point moves out to 200px,
    // so the picture shifts 100px left to keep it under the pointer.
    expect(
      zoomAttachmentView(ATTACHMENT_FIT, 2, { x: 100, y: 0 }, content, stage)
    ).toEqual({ scale: 2, x: -100, y: 0 })
  })

  it("zooms around the centre without a focus", () => {
    expect(
      zoomAttachmentView(ATTACHMENT_FIT, 3, undefined, content, stage)
    ).toEqual({ scale: 3, x: 0, y: 0 })
  })

  it("returns to fit at or below 1", () => {
    expect(
      zoomAttachmentView(
        { scale: 2, x: 100, y: 50 },
        0.9,
        { x: 0, y: 0 },
        content,
        stage
      )
    ).toEqual(ATTACHMENT_FIT)
  })
})

describe("toggleAttachmentZoom", () => {
  it("zooms a fitted picture in at the point, and a zoomed one back to fit", () => {
    expect(
      toggleAttachmentZoom(ATTACHMENT_FIT, { x: 50, y: 0 }, content, stage)
    ).toEqual({ scale: 2, x: -50, y: 0 })
    expect(
      toggleAttachmentZoom(
        { scale: 3, x: 10, y: 10 },
        { x: 0, y: 0 },
        content,
        stage
      )
    ).toEqual(ATTACHMENT_FIT)
  })

  it("opens a big photo at its own pixels, and never less than double", () => {
    const big = { width: content.width * 3, height: content.height * 3 }
    expect(
      toggleAttachmentZoom(ATTACHMENT_FIT, { x: 0, y: 0 }, content, stage, big)
        .scale
    ).toBe(3)
    const small = { width: content.width * 1.2, height: content.height * 1.2 }
    expect(
      toggleAttachmentZoom(
        ATTACHMENT_FIT,
        { x: 0, y: 0 },
        content,
        stage,
        small
      ).scale
    ).toBe(2)
  })
})

describe("getAttachmentWheelScale", () => {
  it("turns a pinch or Cmd/Ctrl wheel into a smooth factor", () => {
    expect(getAttachmentWheelScale(-100)).toBeGreaterThan(1)
    expect(getAttachmentWheelScale(100)).toBeLessThan(1)
    expect(getAttachmentWheelScale(0)).toBe(1)
    // One notch of a mouse wheel is capped so it never leaps.
    expect(getAttachmentWheelScale(-1000)).toBeLessThanOrEqual(1.5)
  })
})

describe("getAttachmentSwipe", () => {
  it("moves on a mostly sideways swipe past a fifth of the stage", () => {
    expect(
      getAttachmentSwipe({ dx: -300, dy: 20, velocity: 0, width: 1000 })
    ).toBe("next")
    expect(
      getAttachmentSwipe({ dx: 300, dy: 20, velocity: 0, width: 1000 })
    ).toBe("previous")
  })

  it("moves on a quick flick even when short", () => {
    expect(
      getAttachmentSwipe({ dx: -60, dy: 5, velocity: 0.8, width: 1000 })
    ).toBe("next")
  })

  it("ignores short or vertical drags", () => {
    expect(
      getAttachmentSwipe({ dx: -60, dy: 0, velocity: 0.1, width: 1000 })
    ).toBeNull()
    expect(
      getAttachmentSwipe({ dx: -300, dy: 400, velocity: 1, width: 1000 })
    ).toBeNull()
  })
})

describe("getAttachmentDuration", () => {
  it("reads a motion token as the page writes it and scales it", () => {
    expect(getAttachmentDuration("250ms", "")).toBe(250)
    expect(getAttachmentDuration(".25s", "2")).toBe(500)
    expect(getAttachmentDuration("250ms", "0")).toBe(0)
    expect(getAttachmentDuration("", "1")).toBe(0)
  })
})
