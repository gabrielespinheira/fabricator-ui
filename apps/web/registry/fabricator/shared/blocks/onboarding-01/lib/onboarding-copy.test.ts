import { describe, expect, it } from "vitest"

import {
  getContinueLabel,
  getSizeNote,
  getStepCopy,
} from "@/registry/fabricator/shared/blocks/onboarding-01/lib/onboarding-copy"
import { getDefaultAnswers } from "@/registry/fabricator/shared/blocks/onboarding-01/lib/onboarding-model"

const answers = {
  ...getDefaultAnswers("ada@acme.com"),
  invites: ["maya@acme.com"],
}

describe("getStepCopy", () => {
  it("says who hears about it before it is created", () => {
    expect(getStepCopy("review", answers).lead).toBe(
      "This sends 1 invitation from ada@acme.com."
    )
    // Invites kept from before the team became one person aren't sent.
    expect(getStepCopy("review", { ...answers, size: 0 }).lead).toBe(
      "Nothing is sent to anyone."
    )
  })

  it("names the workspace, even without a name", () => {
    expect(getStepCopy("ready", answers).title).toBe("Acme is ready")
    expect(getStepCopy("ready", { ...answers, name: " " }).title).toBe(
      "The workspace is ready"
    )
  })
})

describe("getContinueLabel", () => {
  it("says what the press does", () => {
    expect(getContinueLabel({ isReview: false, editing: null })).toBe(
      "Continue"
    )
    expect(getContinueLabel({ isReview: true, editing: "team" })).toBe("Done")
    expect(getContinueLabel({ isReview: true, editing: null })).toBe(
      "Create workspace"
    )
  })
})

describe("getSizeNote", () => {
  it("counts the teams", () => {
    expect(getSizeNote(0)).toContain("Just your own work")
    expect(getSizeNote(1)).toContain("One team")
    expect(getSizeNote(3)).toContain("3 teams")
  })
})
