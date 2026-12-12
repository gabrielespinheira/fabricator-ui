import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"

import { LIVE_NATIVE_PREVIEWS } from "../scripts/native-previews"

function readPage(name: string) {
  return readFileSync(`content/native-docs/${name}.mdx`, "utf8")
}

describe("React Native docs previews", () => {
  it("publishes every bundled example on its own page", () => {
    for (const name of LIVE_NATIVE_PREVIEWS) {
      expect(readPage(name)).toContain(`<NativePreview name="${name}"`)
    }
  })

  it("keeps a device capture for unsupported examples", () => {
    expect(readPage("message-scroller")).toContain(
      '<NativePreview src="/images/native/message-scroller.jpg"'
    )
  })

  it.each(["badge", "switch", "dialog"])(
    "renders %s live with an iOS fallback",
    (name) => {
      expect(readPage(name)).toContain(
        `<NativePreview name="${name}" src="/images/native/${name}.jpg"`
      )
    }
  )

  it("supports examples without a capture", () => {
    expect(readPage("rating")).toContain('<NativePreview name="rating"')
  })

  it("keeps the Apple editor out of the web runtime", () => {
    expect(readPage("editor")).not.toContain('<NativePreview name="editor"')
  })
})
