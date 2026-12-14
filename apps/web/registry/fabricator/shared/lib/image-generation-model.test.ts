import { describe, expect, it } from "vitest"

import {
  formatImageQueuePosition,
  formatImageSize,
  getImageFileName,
  getImageFieldDot,
  getImageFieldFlow,
  getImageFieldFront,
  getImageFieldGlow,
  getImageFieldLens,
  getImageFieldLight,
  getImageFieldRevealRadius,
  getImageFieldPeriod,
  getImageFieldPulse,
  getImageFieldReach,
  getImageFieldRing,
  getImageGenerationLabel,
  getImageGridColumns,
  isImageGenerationWorking,
  isImageGridSettled,
  moveImageGridIndex,
  summarizeImageGrid,
  toImageAgentStatus,
} from "./image-generation-model"

describe("toImageAgentStatus", () => {
  it("reads a queued image as pending and both working stages as running", () => {
    expect(toImageAgentStatus("queued")).toBe("pending")
    expect(toImageAgentStatus("generating")).toBe("running")
    expect(toImageAgentStatus("refining")).toBe("running")
    expect(toImageAgentStatus("complete")).toBe("success")
    expect(toImageAgentStatus("error")).toBe("error")
    expect(toImageAgentStatus("cancelled")).toBe("cancelled")
  })
})

describe("formatImageSize", () => {
  it("writes the pixel size with a multiplication sign", () => {
    expect(formatImageSize(1792, 1024)).toBe("1792 × 1024")
  })
})

describe("formatImageQueuePosition", () => {
  it("says next for the first in line", () => {
    expect(formatImageQueuePosition(1)).toBe("Next in line")
  })

  it("writes English ordinals after that", () => {
    expect(formatImageQueuePosition(2)).toBe("2nd in line")
    expect(formatImageQueuePosition(3)).toBe("3rd in line")
    expect(formatImageQueuePosition(4)).toBe("4th in line")
    expect(formatImageQueuePosition(11)).toBe("11th in line")
    expect(formatImageQueuePosition(12)).toBe("12th in line")
    expect(formatImageQueuePosition(13)).toBe("13th in line")
    expect(formatImageQueuePosition(21)).toBe("21st in line")
    expect(formatImageQueuePosition(102)).toBe("102nd in line")
  })
})

describe("getImageGenerationLabel", () => {
  it("names each stage", () => {
    expect(getImageGenerationLabel("queued")).toBe("Waiting to generate")
    expect(getImageGenerationLabel("generating")).toBe("Generating")
    expect(getImageGenerationLabel("refining")).toBe("Refining details")
    expect(getImageGenerationLabel("error")).toBe(
      "Couldn't generate this image"
    )
  })

  it("says how long a finished image took when it knows", () => {
    expect(getImageGenerationLabel("complete")).toBe("Done")
    expect(getImageGenerationLabel("complete", 14_000)).toBe("Done in 14s")
  })
})

describe("getImageGridColumns", () => {
  it("lays one image full width and two or more in two columns", () => {
    expect(getImageGridColumns(1)).toBe(1)
    expect(getImageGridColumns(2)).toBe(2)
    expect(getImageGridColumns(3)).toBe(2)
    expect(getImageGridColumns(4)).toBe(2)
  })
})

describe("moveImageGridIndex", () => {
  it("moves along a row and stops at its ends", () => {
    expect(moveImageGridIndex(0, "ArrowRight", 4)).toBe(1)
    expect(moveImageGridIndex(1, "ArrowRight", 4)).toBe(2)
    expect(moveImageGridIndex(3, "ArrowRight", 4)).toBe(3)
    expect(moveImageGridIndex(0, "ArrowLeft", 4)).toBe(0)
  })

  it("moves between rows of a 2×2", () => {
    expect(moveImageGridIndex(0, "ArrowDown", 4)).toBe(2)
    expect(moveImageGridIndex(3, "ArrowUp", 4)).toBe(1)
    expect(moveImageGridIndex(1, "ArrowUp", 4)).toBe(1)
  })

  it("stays put below the last row when the cell under is empty", () => {
    expect(moveImageGridIndex(1, "ArrowDown", 3)).toBe(1)
    expect(moveImageGridIndex(0, "ArrowDown", 3)).toBe(2)
  })

  it("goes to the first and last with Home and End", () => {
    expect(moveImageGridIndex(2, "Home", 4)).toBe(0)
    expect(moveImageGridIndex(0, "End", 3)).toBe(2)
  })

  it("flips left and right in a right-to-left page", () => {
    expect(moveImageGridIndex(0, "ArrowLeft", 4, "rtl")).toBe(1)
    expect(moveImageGridIndex(1, "ArrowRight", 4, "rtl")).toBe(0)
  })

  it("ignores other keys", () => {
    expect(moveImageGridIndex(2, "Enter", 4)).toBe(2)
  })
})

describe("isImageGenerationWorking", () => {
  it("works while queued, generating or refining", () => {
    expect(isImageGenerationWorking("queued")).toBe(true)
    expect(isImageGenerationWorking("generating")).toBe(true)
    expect(isImageGenerationWorking("refining")).toBe(true)
    expect(isImageGenerationWorking("complete")).toBe(false)
    expect(isImageGenerationWorking("error")).toBe(false)
    expect(isImageGenerationWorking("cancelled")).toBe(false)
  })
})

describe("isImageGridSettled", () => {
  it("is settled once every slot is done, failed or stopped", () => {
    expect(isImageGridSettled(["complete", "cancelled"])).toBe(true)
    expect(isImageGridSettled(["complete", "error"])).toBe(true)
    expect(isImageGridSettled(["complete", "refining"])).toBe(false)
    expect(isImageGridSettled(["queued"])).toBe(false)
  })
})

describe("summarizeImageGrid", () => {
  it("counts the ready ones while slots still arrive", () => {
    expect(
      summarizeImageGrid(["complete", "complete", "refining", "queued"])
    ).toBe("2 of 4 ready")
  })

  it("counts the images and the time once all are done", () => {
    expect(
      summarizeImageGrid(
        ["complete", "complete", "complete", "complete"],
        18_000
      )
    ).toBe("4 images · 18s")
    expect(summarizeImageGrid(["complete"])).toBe("1 image")
  })

  it("says how many failed", () => {
    expect(summarizeImageGrid(["complete", "error", "complete"])).toBe(
      "2 images · 1 failed"
    )
    expect(summarizeImageGrid(["error", "error"])).toBe("2 failed")
  })

  it("says how many were stopped", () => {
    expect(
      summarizeImageGrid(["complete", "cancelled", "cancelled"], 9000)
    ).toBe("1 image · 2 stopped")
    expect(summarizeImageGrid(["cancelled"])).toBe("1 stopped")
  })
})

describe("getImageFieldRing", () => {
  it("counts dots from the centre along both axes, so rings are diamonds", () => {
    expect(getImageFieldRing(5, 5, 11, 11)).toBe(0)
    expect(getImageFieldRing(5, 2, 11, 11)).toBe(3)
    expect(getImageFieldRing(7, 6, 11, 11)).toBe(3)
  })

  it("centres between the middle dots of an even grid", () => {
    expect(getImageFieldRing(4, 4, 10, 10)).toBe(1)
    expect(getImageFieldRing(5, 5, 10, 10)).toBe(1)
  })
})

describe("getImageFieldReach", () => {
  it("travels about a quarter of the shorter side", () => {
    expect(getImageFieldReach(32, 32)).toBe(8)
    expect(getImageFieldReach(40, 20)).toBe(5)
  })

  it("travels a few rings even in a small slot", () => {
    expect(getImageFieldReach(6, 6)).toBe(3)
  })
})

describe("getImageFieldGlow", () => {
  it("is dark as a pulse starts and ends", () => {
    expect(getImageFieldGlow(3, 12, 0)).toBe(0)
    expect(getImageFieldGlow(3, 12, 1)).toBeCloseTo(0)
  })

  it("lights the rings at its front, which travels outward", () => {
    const early = [0, 2, 4, 6, 8, 10, 12].map((ring) =>
      getImageFieldGlow(ring, 12, 0.3)
    )
    const late = [0, 2, 4, 6, 8, 10, 12].map((ring) =>
      getImageFieldGlow(ring, 12, 0.7)
    )
    const peak = (glows: number[]) => glows.indexOf(Math.max(...glows))
    expect(peak(late)).toBeGreaterThan(peak(early))
  })

  it("stays between dark and fully lit", () => {
    for (let ring = 0; ring <= 14; ring++) {
      for (let phase = 0; phase <= 1; phase += 0.05) {
        const glow = getImageFieldGlow(ring, 12, phase)
        expect(glow).toBeGreaterThanOrEqual(0)
        expect(glow).toBeLessThanOrEqual(1)
      }
    }
  })
})

describe("getImageFieldLight", () => {
  it("keeps a ring lit through the whole loop, one pulse rising as the last fades", () => {
    for (let phase = 0; phase < 1; phase += 0.05) {
      const brightest = Math.max(
        ...Array.from({ length: 13 }, (_, ring) =>
          getImageFieldLight(ring, 12, phase)
        )
      )
      expect(brightest).toBeGreaterThan(0.5)
    }
  })

  it("is the brighter of two pulses half a loop apart", () => {
    expect(getImageFieldLight(4, 12, 0.2)).toBe(
      Math.max(getImageFieldGlow(4, 12, 0.2), getImageFieldGlow(4, 12, 0.7))
    )
  })
})

describe("getImageFieldPeriod", () => {
  it("is a few reveals long, read as the page writes the token", () => {
    expect(getImageFieldPeriod("700ms", "")).toBe(1680)
    expect(getImageFieldPeriod(".7s", "1")).toBe(1680)
    expect(getImageFieldPeriod("700ms", "2")).toBe(3360)
  })

  it("takes a reveal already in milliseconds, as React Native reads it", () => {
    expect(getImageFieldPulse(700)).toBe(1680)
  })

  it("is zero, so the field holds still, when motion is off", () => {
    expect(getImageFieldPeriod("700ms", "0")).toBe(0)
    expect(getImageFieldPeriod("", "")).toBe(0)
  })
})

describe("getImageGenerationLabel for a stopped image", () => {
  it("says it stopped", () => {
    expect(getImageGenerationLabel("cancelled")).toBe("Stopped")
  })
})

describe("getImageFieldLens", () => {
  it("is full at the pointer and gone at the edge of its reach", () => {
    expect(getImageFieldLens(0, 100)).toBe(1)
    expect(getImageFieldLens(100, 100)).toBe(0)
    expect(getImageFieldLens(150, 100)).toBe(0)
  })

  it("falls off smoothly and keeps falling", () => {
    const near = getImageFieldLens(25, 100)
    const mid = getImageFieldLens(50, 100)
    const far = getImageFieldLens(75, 100)
    expect(near).toBeGreaterThan(mid)
    expect(mid).toBeGreaterThan(far)
    expect(mid).toBeCloseTo(0.5, 5)
  })

  it("is 0 with no reach", () => {
    expect(getImageFieldLens(0, 0)).toBe(0)
  })
})

describe("getImageFieldFlow", () => {
  it("stays between 0 and 1", () => {
    for (let x = 0; x < 400; x += 37)
      for (let t = 0; t < 10; t += 1.3) {
        const flow = getImageFieldFlow(x, x * 0.6, t)
        expect(flow).toBeGreaterThanOrEqual(0)
        expect(flow).toBeLessThanOrEqual(1)
      }
  })

  it("moves with time", () => {
    expect(getImageFieldFlow(120, 80, 0)).not.toBeCloseTo(
      getImageFieldFlow(120, 80, 1),
      2
    )
  })
})

describe("getImageFieldFront", () => {
  it("is nothing without progress", () => {
    expect(getImageFieldFront(50, 200, undefined, 10)).toEqual({
      developed: 0,
      edge: 0,
    })
  })

  it("develops the rows above the front and lights the front", () => {
    const above = getImageFieldFront(20, 200, 0.5, 10)
    const at = getImageFieldFront(100, 200, 0.5, 10)
    const below = getImageFieldFront(190, 200, 0.5, 10)
    expect(above.developed).toBe(1)
    expect(below.developed).toBe(0)
    expect(at.edge).toBe(1)
    expect(above.edge).toBeLessThan(0.01)
    expect(below.edge).toBeLessThan(0.01)
  })
})

describe("getImageFieldDot", () => {
  const base = {
    x: 100,
    y: 100,
    time: 0,
    strength: 1,
    pointer: null,
    reach: 80,
    gap: 10,
    height: 200,
  }

  it("rests at its place, dim and small, with no pointer", () => {
    const dot = getImageFieldDot({ ...base, time: 0 })
    expect(dot.x).toBe(100)
    expect(dot.y).toBe(100)
    expect(dot.alpha).toBeGreaterThan(0.1)
    expect(dot.alpha).toBeLessThan(0.6)
  })

  it("swells and lights near the pointer and pushes away from it", () => {
    const rest = getImageFieldDot(base)
    const lit = getImageFieldDot({
      ...base,
      pointer: { x: 90, y: 100, presence: 1 },
    })
    expect(lit.alpha).toBeGreaterThan(rest.alpha)
    expect(lit.radius).toBeGreaterThan(rest.radius)
    expect(lit.x).toBeGreaterThan(100)
    expect(lit.y).toBeCloseTo(100, 5)
  })

  it("only lights under Reduce Motion: the dots stay put", () => {
    const lit = getImageFieldDot({
      ...base,
      pointer: { x: 90, y: 100, presence: 1 },
      isStill: true,
    })
    expect(lit.x).toBe(100)
    expect(lit.alpha).toBeGreaterThan(getImageFieldDot(base).alpha)
  })

  it("ignores a pointer that has left", () => {
    const gone = getImageFieldDot({
      ...base,
      pointer: { x: 90, y: 100, presence: 0 },
    })
    expect(gone).toEqual(getImageFieldDot(base))
  })

  it("is quieter at a lower strength", () => {
    const pointer = { x: 95, y: 100, presence: 1 }
    expect(
      getImageFieldDot({ ...base, pointer, strength: 0.45 }).alpha
    ).toBeLessThan(getImageFieldDot({ ...base, pointer }).alpha)
  })
})

describe("getImageFieldRevealRadius", () => {
  it("reaches the farthest corner from where it starts, plus a soft edge", () => {
    expect(getImageFieldRevealRadius(0, 0, 300, 400, 20)).toBe(520)
    expect(getImageFieldRevealRadius(150, 200, 300, 400, 0)).toBe(250)
  })
})

describe("getImageFileName", () => {
  it("names a download after its prompt, with the source's extension", () => {
    expect(
      getImageFileName(
        "A quiet mountain landscape at sunrise, low mist",
        "https://cdn.test/a/b.webp?w=900"
      )
    ).toBe("a-quiet-mountain-landscape-at-sunrise-low-mist.webp")
  })

  it("keeps it short and falls back to png and a plain name", () => {
    expect(getImageFileName("x".repeat(90), "blob:abc")).toBe(
      `${"x".repeat(60)}.png`
    )
    expect(getImageFileName(undefined, "data:image/jpeg;base64,AAA")).toBe(
      "generated-image.jpg"
    )
    expect(getImageFileName("  !!  ", "/i.PNG")).toBe("generated-image.png")
  })
})
