import { describe, expect, it } from "vitest"

import {
  checkMailFiles,
  fromDraftFiles,
  MAIL_SAMPLE_FILES,
  parseFileSize,
  toDraftFiles,
  toMailAttachments,
} from "@/registry/native/blocks/mail-01/lib/mail-sample-files"

describe("parseFileSize", () => {
  it("reads the sample's sizes in bytes", () => {
    expect(parseFileSize("212 KB")).toBe(217_088)
    expect(parseFileSize("1.8 MB")).toBe(1_887_437)
    expect(parseFileSize("512 B")).toBe(512)
  })
})

describe("the sample files", () => {
  it("offers each file the sample mail carries once, in its order", () => {
    expect(MAIL_SAMPLE_FILES.map(({ name }) => name)).toEqual([
      "q4-plan-draft-v3.pdf",
      "setup-funnel.xlsx",
      "onboarding-flow-v4.png",
      "northwind-renewal-2027.pdf",
      "sintra-offsite-agenda.pdf",
      "figma-receipt-nov-2026.pdf",
      "northwind-vendor-security-questionnaire-2027-final.docx",
      "offsite-expenses.xlsx",
      "arrabida-climbing.zip",
    ])
  })

  // Sent, a file reads in the thread as it did where it came from.
  it("sends each one with the size the sample mail shows", () => {
    expect(toMailAttachments(MAIL_SAMPLE_FILES.slice(0, 3))).toEqual([
      { name: "q4-plan-draft-v3.pdf", size: "1.8 MB" },
      { name: "setup-funnel.xlsx", size: "212 KB" },
      { name: "onboarding-flow-v4.png", size: "2.4 MB" },
    ])
  })

  it("turns away a file over 25 MB, as the website does", () => {
    const { accepted, error } = checkMailFiles(MAIL_SAMPLE_FILES)
    expect(accepted.map(({ name }) => name)).not.toContain(
      "arrabida-climbing.zip"
    )
    expect(error).toBe("arrabida-climbing.zip is over the 25 MB limit.")
    expect(checkMailFiles(MAIL_SAMPLE_FILES.slice(0, 2)).error).toBeUndefined()
  })

  it("comes back out of a reply draft as it went in", () => {
    const files = MAIL_SAMPLE_FILES.slice(0, 2)
    expect(fromDraftFiles(toDraftFiles(files))).toEqual(files)
    expect(fromDraftFiles(undefined)).toEqual([])
  })
})
