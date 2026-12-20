import { describe, expect, it } from "vitest"

import {
  getSampleFiles,
  parseFileSize,
  pickReply,
  SAMPLE_FILES,
  toMessageBodies,
} from "./use-messenger"

const photos = SAMPLE_FILES.filter((file) => file.mimeType === "image/jpeg")
const files = SAMPLE_FILES.filter((file) => file.mimeType === undefined)

// The test can't reach the website's modules through the demo's aliases, so
// the sizes are checked against what formatFileSize prints, by hand.
describe("parseFileSize", () => {
  it("reads the sample's sizes in bytes", () => {
    expect(parseFileSize("1.2 MB")).toBe(1_258_291)
    expect(parseFileSize("48 KB")).toBe(49_152)
    expect(parseFileSize("8.4 MB")).toBe(8_808_038)
    expect(parseFileSize("512 B")).toBe(512)
  })
})

describe("the sample files", () => {
  it("offers six of the conversations' photos, each once", () => {
    expect(photos).toHaveLength(6)
    expect(new Set(photos.map(({ uri }) => uri)).size).toBe(6)
    expect(photos[0]).toEqual({
      uri: expect.stringContaining("1585208798174-6cedd86e019a"),
      name: "photo-1.jpg",
      mimeType: "image/jpeg",
      alt: "A yellow tram climbing a street between old buildings",
    })
  })

  it("offers every file the conversations shared, each once", () => {
    expect(files.map(({ name }) => name)).toEqual([
      "lisbon-offsite-agenda.pdf",
      "rooms-and-flights.xlsx",
      "checkout-spec.pdf",
      "icon-clicks-november.csv",
      "brand-guidelines-v3.pdf",
    ])
    // Sent, each prints the size the conversation showed.
    expect(
      toMessageBodies("", files).map((body) =>
        body.kind === "file" ? body.size : body.kind
      )
    ).toEqual(["1.2 MB", "48 KB", "840 KB", "212 KB", "8.4 MB"])
  })

  it("is worked out from the conversations it is given", () => {
    expect(getSampleFiles([])).toEqual([])
  })
})

describe("toMessageBodies", () => {
  it("sends each file as its own message, then the text", () => {
    const [photo] = photos
    const [file] = files
    if (!photo || !file) throw new Error("The sample has photos and files")
    expect(toMessageBodies("For Thursday", [photo, file])).toEqual([
      { kind: "image", src: photo.uri, alt: photo.alt },
      { kind: "file", name: file.name, size: "1.2 MB" },
      { kind: "text", text: "For Thursday" },
    ])
  })

  it("names a photo it doesn't know by its file name", () => {
    expect(
      toMessageBodies("", [
        { uri: "file:///beach.png", name: "beach.png", mimeType: "image/png" },
      ])
    ).toEqual([{ kind: "image", src: "file:///beach.png", alt: "beach.png" }])
  })

  it("adds nothing for an empty draft without files", () => {
    expect(toMessageBodies("", [])).toEqual([])
  })
})

describe("pickReply", () => {
  it("answers in turn, starting over at the end", () => {
    expect(pickReply("maya", 0)?.text).toBe("On it")
    expect(pickReply("maya", 1)?.text).toBe("Staging in ten minutes")
    expect(pickReply("maya", 2)?.text).toBe("On it")
  })

  it("leaves a conversation without sample answers unanswered", () => {
    expect(pickReply("nobody", 0)).toBeUndefined()
  })
})
