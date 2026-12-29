import { describe, expect, it } from "vitest"

import {
  ASSISTANT_SAMPLE_FILES,
  parseFileSize,
  toAssistantAttachments,
} from "@/registry/native/blocks/assistant-01/lib/assistant-sample-files"

describe("parseFileSize", () => {
  it("reads the sample's sizes in bytes", () => {
    expect(parseFileSize("298 KB")).toBe(305_152)
    expect(parseFileSize("1.2 MB")).toBe(1_258_291)
    expect(parseFileSize("512 B")).toBe(512)
  })
})

describe("the sample files", () => {
  it("offers the revenue export first, then the launch brief", () => {
    expect(ASSISTANT_SAMPLE_FILES.map(({ name }) => name)).toEqual([
      "q3-revenue.csv",
      "launch-brief.md",
    ])
  })

  // The website's sample file is 305,152 bytes ("298 KB"): sent, the export
  // carries the same size, so the assistant knows it as the file it reads.
  it("sends each one with its size in bytes and its type", () => {
    expect(
      toAssistantAttachments(
        ASSISTANT_SAMPLE_FILES.map((file, index) => ({
          id: `f${index}`,
          name: file.name,
          size: file.size,
          type: file.mimeType,
        }))
      )
    ).toEqual([
      {
        id: "f0",
        name: "q3-revenue.csv",
        size: 305_152,
        mediaType: "text/csv",
      },
      {
        id: "f1",
        name: "launch-brief.md",
        size: 1024,
        mediaType: "text/markdown",
      },
    ])
  })
})
