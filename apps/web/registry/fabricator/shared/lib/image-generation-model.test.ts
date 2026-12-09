import { describe, expect, it } from "vitest"

import {
  formatImageQueuePosition,
  formatImageSize,
  getImageFieldGlow,
  getImageFieldLight,
  getImageFieldPeriod,
  getImageFieldPulse,
  getImageFieldReach,
  getImageFieldRing,
  getImageGenerationLabel,
  getImageGridColumns,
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

describe("isImageGridSettled", () => {
  it("is settled once every slot is done or failed", () => {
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
