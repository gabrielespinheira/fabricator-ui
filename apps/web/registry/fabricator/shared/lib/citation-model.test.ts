import { describe, expect, it } from "vitest"

import {
  getCitationGroup,
  getSourceInitial,
  getSourceSite,
  splitCitations,
  type CitationSource,
} from "./citation-model"

const page: CitationSource = {
  id: "mdn",
  title: "Animating list insertions",
  url: "https://www.developer.mozilla.org/en-US/docs/View_Transitions",
}
const file: CitationSource = {
  id: "guide",
  title: "motion-guidelines.pdf",
  page: 12,
}

describe("splitCitations", () => {
  it("leaves text without markers alone", () => {
    expect(splitCitations("No sources here.")).toEqual([
      { kind: "text", text: "No sources here." },
    ])
  })

  it("reads footnote, bracket and lenticular markers", () => {
    expect(splitCitations("A[^1], b【2】 and c [3].")).toEqual([
      { kind: "text", text: "A" },
      { kind: "cite", indexes: [1] },
      { kind: "text", text: ", b" },
      { kind: "cite", indexes: [2] },
      { kind: "text", text: " and c " },
      { kind: "cite", indexes: [3] },
      { kind: "text", text: "." },
    ])
  })

  it("groups markers that follow each other, with spaces or commas between", () => {
    expect(splitCitations("Both ship one [2][5], [6] [7].")).toEqual([
      { kind: "text", text: "Both ship one " },
      { kind: "cite", indexes: [2, 5, 6, 7] },
      { kind: "text", text: "." },
    ])
  })

  it("keeps a marker that opens the text", () => {
    expect(splitCitations("[1] says so")).toEqual([
      { kind: "cite", indexes: [1] },
      { kind: "text", text: " says so" },
    ])
  })

  it("leaves brackets that aren't numbers", () => {
    expect(splitCitations("Press [Enter] or [x]")).toEqual([
      { kind: "text", text: "Press [Enter] or [x]" },
    ])
  })
})

describe("getCitationGroup", () => {
  it("shows one or two marks as they are", () => {
    expect(getCitationGroup([2, 5])).toEqual({ shown: [2, 5], hidden: [] })
  })

  it("folds three or more into the first and a count", () => {
    expect(getCitationGroup([2, 5, 6, 7])).toEqual({
      shown: [2],
      hidden: [5, 6, 7],
    })
  })
})

describe("getSourceSite", () => {
  it("names a page by its host, without www", () => {
    expect(getSourceSite(page)).toBe("developer.mozilla.org")
  })

  it("names a file by its page", () => {
    expect(getSourceSite(file)).toBe("p. 12")
  })

  it("has no site for an address it can't read", () => {
    expect(getSourceSite({ id: "x", title: "X", url: "not a url" })).toBe(
      undefined
    )
  })
})

describe("getSourceInitial", () => {
  it("takes the site's first letter for the tile", () => {
    expect(getSourceInitial(page)).toBe("D")
  })

  it("takes the title's for a file", () => {
    expect(getSourceInitial(file)).toBe("M")
  })
})
