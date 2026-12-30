import { describe, expect, it } from "bun:test"

import {
  getApplyLabel,
  proposeChange,
} from "@/registry/fabricator/shared/blocks/copilot-01/lib/copilot-proposal-model"

const owner = { id: "t-1", field: "owner", to: "Maya Chen" } as const
const due = { id: "t-2", field: "due", to: "2026-03-20" } as const

describe("getApplyLabel", () => {
  it("says what the button will do", () => {
    expect(getApplyLabel([owner])).toBe("Move it")
    expect(getApplyLabel([owner, owner])).toBe("Move both")
    expect(getApplyLabel([owner, due])).toBe("Apply both")
    expect(getApplyLabel([due, due, owner])).toBe("Apply all 3")
  })
})

describe("the proposal's one line", () => {
  const getText = (input: object, output?: object) =>
    proposeChange.text?.({ input, output } as never)

  it("asks, then says what the person chose", () => {
    const input = { summary: "Move 2 tasks", changes: [owner, due] }
    expect(getText(input)).toBe("Move 2 tasks")
    expect(getText(input, { applied: true })).toBe("Applied: Move 2 tasks")
    expect(getText(input, { applied: false })).toBe("Discarded the change")
  })

  it("has words while its input streams in", () => {
    expect(getText({})).toBe("Proposing a change")
  })
})
