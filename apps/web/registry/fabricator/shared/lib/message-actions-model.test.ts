import { describe, expect, it } from "vitest"

import {
  getMessageBranch,
  toggleMessageFeedback,
} from "./message-actions-model"

describe("toggleMessageFeedback", () => {
  it("rates a reply that has no rating", () => {
    expect(toggleMessageFeedback(null, "good")).toBe("good")
    expect(toggleMessageFeedback(null, "bad")).toBe("bad")
  })

  it("switches to the other rating", () => {
    expect(toggleMessageFeedback("good", "bad")).toBe("bad")
  })

  it("clears the rating when the same one is pressed again", () => {
    expect(toggleMessageFeedback("bad", "bad")).toBeNull()
  })
})

describe("getMessageBranch", () => {
  it("counts from one for people", () => {
    expect(getMessageBranch(1, 2)).toEqual({
      label: "2 / 2",
      spokenLabel: "Reply 2 of 2",
      hasPrevious: true,
      hasNext: false,
    })
  })

  it("has no previous reply on the first", () => {
    expect(getMessageBranch(0, 3)).toMatchObject({
      label: "1 / 3",
      hasPrevious: false,
      hasNext: true,
    })
  })

  it("has a reply either side in the middle", () => {
    expect(getMessageBranch(1, 3)).toMatchObject({
      hasPrevious: true,
      hasNext: true,
    })
  })
})
