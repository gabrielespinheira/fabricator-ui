import { describe, expect, it } from "vitest"

import {
  canSelectStep,
  getStepGrow,
  getStepMark,
  getStepState,
  getStepStatusLabel,
} from "./stepper-model"

describe("getStepState", () => {
  it("places each step against the current one", () => {
    expect(getStepState(1, 2)).toBe("complete")
    expect(getStepState(2, 2)).toBe("current")
    expect(getStepState(3, 2)).toBe("upcoming")
  })

  it("completes every step once current passes the last", () => {
    expect(getStepState(4, 5)).toBe("complete")
  })
})

describe("getStepMark", () => {
  it("shows the number until a step is done, then a check", () => {
    expect(getStepMark({ state: "upcoming" })).toBe("number")
    expect(getStepMark({ state: "current" })).toBe("number")
    expect(getStepMark({ state: "complete" })).toBe("check")
  })

  it("shows the error mark on an invalid step, wherever it stands", () => {
    expect(getStepMark({ state: "complete", invalid: true })).toBe("error")
    expect(getStepMark({ state: "upcoming", invalid: true })).toBe("error")
  })
})

describe("getStepStatusLabel", () => {
  it("names a step's outcome for screen readers", () => {
    expect(getStepStatusLabel({ state: "complete" })).toBe("done")
    expect(getStepStatusLabel({ state: "current", invalid: true })).toBe(
      "has an error"
    )
  })

  it("adds nothing to a step without an outcome", () => {
    expect(getStepStatusLabel({ state: "current" })).toBeUndefined()
    expect(getStepStatusLabel({ state: "upcoming" })).toBeUndefined()
  })
})

describe("canSelectStep", () => {
  it("moves to any other step that isn't disabled", () => {
    expect(canSelectStep({ step: 1, current: 3 })).toBe(true)
    expect(canSelectStep({ step: 4, current: 3 })).toBe(true)
  })

  it("stays put for the current step and refuses a disabled one", () => {
    expect(canSelectStep({ step: 3, current: 3 })).toBe(false)
    expect(canSelectStep({ step: 1, current: 3, disabled: true })).toBe(false)
  })
})

describe("getStepGrow", () => {
  it("shares a wide row equally", () => {
    expect(getStepGrow({ state: "current", isNarrow: false })).toBe(1)
    expect(getStepGrow({ state: "upcoming", isNarrow: false })).toBe(1)
  })

  it("gives the current step three parts of a narrow row for its words", () => {
    expect(getStepGrow({ state: "current", isNarrow: true })).toBe(3)
    expect(getStepGrow({ state: "complete", isNarrow: true })).toBe(1)
  })

  it("keeps one part for a current step with no words", () => {
    expect(
      getStepGrow({ state: "current", isNarrow: true, hasContent: false })
    ).toBe(1)
  })
})
