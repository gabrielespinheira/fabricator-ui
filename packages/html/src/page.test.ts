import { describe, expect, it } from "vitest"

import { getFrameUrl, readPageSettings, readWidths } from "./page"

describe("readPageSettings", () => {
  it("reads every setting", () => {
    expect(
      readPageSettings(
        "?theme=dark&fidelity=low&notes=off&wf-strict&frames=390,1280&wf-frame=390&look=radius=large,density=compact"
      )
    ).toEqual({
      theme: "dark",
      fidelity: "low",
      notesHidden: true,
      strict: true,
      frames: [390, 1280],
      frame: 390,
      look: "radius=large,density=compact",
    })
  })

  it("ignores unknown values", () => {
    expect(readPageSettings("?theme=blue&fidelity=high&wf-frame=x")).toEqual({
      notesHidden: false,
      strict: false,
    })
  })
})

describe("readWidths", () => {
  it("keeps sensible widths only", () => {
    expect(readWidths("390, 20, abc, 1440")).toEqual([390, 1440])
    expect(readWidths("")).toBeUndefined()
  })
})

describe("getFrameUrl", () => {
  it("drops the frames list and keeps other parameters", () => {
    expect(
      getFrameUrl("http://localhost/page.html?frames=390,768&theme=dark", 390)
    ).toBe("http://localhost/page.html?theme=dark&wf-frame=390")
  })
})
