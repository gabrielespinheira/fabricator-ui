import { describe, expect, it } from "vitest"

import { getLanguages } from "./code-editor-languages"

const getLabels = () => getLanguages().map(({ label }) => label)

describe("getLanguages", () => {
  it("lists each language once", () => {
    const languages = getLanguages()
    const names = languages.map(({ name }) => name)
    expect(new Set(names).size).toBe(names.length)
    expect(new Set(getLabels()).size).toBe(names.length)
    expect(names.length).toBeGreaterThan(100)
  })

  it("starts with the ones most files are in", () => {
    const labels = getLabels()
    const at = (label: string) => labels.indexOf(label)
    for (const label of ["TypeScript", "Python", "Go", "Plain text"]) {
      expect(at(label)).toBeGreaterThanOrEqual(0)
      expect(at(label)).toBeLessThan(at("APL"))
    }
  })

  it("adds what a highlighter reads", () => {
    const highlighter = {
      reads: (name: string) => name === "astro",
      load: () => Promise.reject(new Error("Not read here")),
    }
    const names = getLanguages(highlighter).map(({ name }) => name)
    expect(names).toContain("astro")
    expect(getLanguages().map(({ name }) => name)).not.toContain("astro")
  })
})
