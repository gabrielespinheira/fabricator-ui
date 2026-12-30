import { describe, expect, it } from "vitest"

import {
  getDefaultAnswers,
  withUse,
} from "@/registry/bases/__base__/blocks/onboarding-01/lib/onboarding-model"
import {
  readDraft,
  writeDraft,
} from "@/registry/native/blocks/onboarding-01/lib/onboarding-draft"

const email = "ada@acme.com"
const answers = {
  ...withUse(getDefaultAnswers(email), "customers"),
  invites: ["maya@acme.com"],
}

describe("readDraft", () => {
  it("starts from the email without a draft", () => {
    expect(readDraft(null, email)).toEqual({
      answers: getDefaultAnswers(email),
      step: "use",
    })
  })

  it("comes back to the step it was left on", () => {
    const draft = { answers, step: "invite" } as const
    expect(readDraft(writeDraft(draft), email)).toEqual(draft)
  })

  it("stops at an answer that is missing", () => {
    const draft = writeDraft({
      answers: { ...answers, name: "" },
      step: "review",
    })
    expect(readDraft(draft, email).step).toBe("workspace")
  })

  it("starts over from what it can't read", () => {
    expect(readDraft("{", email).step).toBe("use")
    expect(readDraft("null", email).step).toBe("use")
    expect(readDraft('{"step":4}', email).step).toBe("use")
  })
})
