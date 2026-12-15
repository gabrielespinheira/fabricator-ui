import { describe, expect, it } from "vitest"

import {
  getEffortEnergy,
  getEffortIndexAtPoint,
  getEffortOffset,
  getEffortState,
  getModelPickerRowIndex,
  getModelPickerTypeaheadIndex,
} from "@/registry/fabricator/shared/lib/model-picker-model"

describe("getEffortState", () => {
  it("rests in the middle, unchosen, without a value", () => {
    expect(
      getEffortState({ count: 4, chosenIndex: -1, preview: null })
    ).toEqual({ index: 1, isChosen: false, isPeak: false })
    expect(
      getEffortState({ count: 5, chosenIndex: -1, preview: null })
    ).toEqual({ index: 2, isChosen: false, isPeak: false })
  })

  it("shows the chosen level, peaking at the top one", () => {
    expect(getEffortState({ count: 4, chosenIndex: 2, preview: null })).toEqual(
      {
        index: 2,
        isChosen: true,
        isPeak: false,
      }
    )
    expect(getEffortState({ count: 4, chosenIndex: 3, preview: null })).toEqual(
      {
        index: 3,
        isChosen: true,
        isPeak: true,
      }
    )
  })

  it("follows a drag's preview over the chosen level", () => {
    expect(getEffortState({ count: 4, chosenIndex: -1, preview: 3 })).toEqual({
      index: 3,
      isChosen: true,
      isPeak: true,
    })
    expect(getEffortState({ count: 4, chosenIndex: 3, preview: 0 })).toEqual({
      index: 0,
      isChosen: true,
      isPeak: false,
    })
  })

  it("never peaks with a single level", () => {
    expect(getEffortState({ count: 1, chosenIndex: 0, preview: null })).toEqual(
      {
        index: 0,
        isChosen: true,
        isPeak: false,
      }
    )
  })
})

describe("getEffortOffset", () => {
  // The same 124pt track with a 24pt thumb as getEffortIndexAtPoint's tests.
  const track = { width: 124, thumb: 24, count: 3 }

  it("keeps the thumb inside the track's ends", () => {
    expect(getEffortOffset({ ...track, index: 0 })).toBe(0)
    expect(getEffortOffset({ ...track, index: 1 })).toBe(50)
    expect(getEffortOffset({ ...track, index: 2 })).toBe(100)
  })

  it("places a level's centre where a press picks it", () => {
    for (const index of [0, 1, 2]) {
      const centre = getEffortOffset({ ...track, index }) + track.thumb / 2
      expect(getEffortIndexAtPoint({ ...track, left: 0, x: centre })).toBe(
        index
      )
    }
  })

  it("takes a fractional index, for a thumb between levels", () => {
    expect(getEffortOffset({ ...track, index: 0.5 })).toBe(25)
  })

  it("stays at the start before the track is measured", () => {
    expect(getEffortOffset({ ...track, width: 0, index: 2 })).toBe(0)
    expect(getEffortOffset({ width: 124, thumb: 24, count: 1, index: 0 })).toBe(
      0
    )
  })
})

describe("getEffortEnergy", () => {
  it("gives high, xhigh and max rising energy among five levels", () => {
    const energies = [0, 1, 2, 3, 4].map((index) => getEffortEnergy(index, 5))
    expect(energies).toEqual([0, 0, 1, 2, 3])
  })

  it("starts the energy in the upper half of four levels", () => {
    expect([0, 1, 2, 3].map((index) => getEffortEnergy(index, 4))).toEqual([
      0, 0, 1, 3,
    ])
  })

  it("keeps the top level at full energy with two or three levels", () => {
    expect([0, 1].map((index) => getEffortEnergy(index, 2))).toEqual([0, 3])
    expect([0, 1, 2].map((index) => getEffortEnergy(index, 3))).toEqual([
      0, 1, 3,
    ])
  })

  it("ramps through seven levels without skipping a tier", () => {
    expect(
      [0, 1, 2, 3, 4, 5, 6].map((index) => getEffortEnergy(index, 7))
    ).toEqual([0, 0, 0, 1, 2, 2, 3])
  })

  it("has none with a single level", () => {
    expect(getEffortEnergy(0, 1)).toBe(0)
  })
})

describe("getModelPickerRowIndex", () => {
  it("moves down and up, wrapping at the ends", () => {
    expect(getModelPickerRowIndex("ArrowDown", 0, 4)).toBe(1)
    expect(getModelPickerRowIndex("ArrowDown", 3, 4)).toBe(0)
    expect(getModelPickerRowIndex("ArrowUp", 0, 4)).toBe(3)
    expect(getModelPickerRowIndex("ArrowUp", 2, 4)).toBe(1)
  })

  it("enters from outside the rows at the first or last", () => {
    expect(getModelPickerRowIndex("ArrowDown", -1, 4)).toBe(0)
    expect(getModelPickerRowIndex("ArrowUp", -1, 4)).toBe(3)
  })

  it("jumps with Home and End", () => {
    expect(getModelPickerRowIndex("Home", 2, 4)).toBe(0)
    expect(getModelPickerRowIndex("End", 0, 4)).toBe(3)
  })

  it("ignores other keys and empty lists", () => {
    expect(getModelPickerRowIndex("ArrowLeft", 1, 4)).toBeNull()
    expect(getModelPickerRowIndex("ArrowDown", -1, 0)).toBeNull()
  })
})

describe("getModelPickerTypeaheadIndex", () => {
  const labels = [
    "Select model",
    "Auto",
    "Claude Fable 5.1",
    "Claude Opus 5.5",
    "GPT-6 Astra",
    "Gemini 4 Argon",
  ]

  it("finds the next row starting with a letter, after the current one", () => {
    expect(getModelPickerTypeaheadIndex(labels, "c", 0)).toBe(2)
    expect(getModelPickerTypeaheadIndex(labels, "c", 2)).toBe(3)
    expect(getModelPickerTypeaheadIndex(labels, "c", 3)).toBe(2)
  })

  it("keeps the current row while a longer prefix still matches it", () => {
    expect(getModelPickerTypeaheadIndex(labels, "claude o", 2)).toBe(3)
    expect(getModelPickerTypeaheadIndex(labels, "ge", 4)).toBe(5)
    expect(getModelPickerTypeaheadIndex(labels, "gp", 4)).toBe(4)
  })

  it("cycles on a repeated letter", () => {
    expect(getModelPickerTypeaheadIndex(labels, "gg", 4)).toBe(5)
  })

  it("ignores case and leading space, and misses with -1", () => {
    expect(getModelPickerTypeaheadIndex(labels, "AU", -1)).toBe(1)
    expect(getModelPickerTypeaheadIndex(["  Auto"], "a", -1)).toBe(0)
    expect(getModelPickerTypeaheadIndex(labels, "z", 0)).toBe(-1)
  })
})

describe("getModelPickerTypeaheadIndex from outside the rows", () => {
  it("searches from the first row", () => {
    expect(getModelPickerTypeaheadIndex(["Gemini", "Grok"], "g", -1)).toBe(0)
  })
})
