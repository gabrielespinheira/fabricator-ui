import { describe, expect, it } from "vitest"

import { findNewViolations, findStaticImports, isOverBudget } from "./baselines"

describe("findStaticImports", () => {
  it("resolves static imports from minified ESM against the importing file", () => {
    const entry = `import{a as b}from"./chunks/react-1.js";import"./chunks/side-2.js";const c=()=>import("./chunks/lazy-3.js");`
    expect(findStaticImports(entry, "fabricator.js")).toEqual([
      "chunks/react-1.js",
      "chunks/side-2.js",
    ])
    expect(
      findStaticImports(`import{x}from"./shared-4.js";`, "chunks/react-1.js")
    ).toEqual(["chunks/shared-4.js"])
  })
})

describe("isOverBudget", () => {
  const baseline = {
    initialJavascriptGzip: 100_000,
    cssGzip: 120_000,
    tolerance: 0.05,
  }

  it("passes sizes within the tolerance", () => {
    expect(
      isOverBudget(
        { initialJavascriptGzip: 104_000, cssGzip: 90_000 },
        baseline
      )
    ).toEqual([])
  })

  it("names each size that grew past the tolerance", () => {
    expect(
      isOverBudget(
        { initialJavascriptGzip: 106_000, cssGzip: 120_000 },
        baseline
      )
    ).toEqual([
      "initialJavascriptGzip is 106000 B, over the 100000 B baseline by more than 5%. Shrink it, or raise packages/html/size-baseline.json in the same change and say why.",
    ])
  })
})

describe("findNewViolations", () => {
  const baseline = {
    "button-rounded": ["button-name"],
    "card-plan": ["color-contrast"],
  }

  it("reports rules a snippet didn't break before, and snippets that are now clean", () => {
    expect(
      findNewViolations(
        {
          "button-rounded": ["button-name", "label"],
          "card-plan": [],
          "label-demo": ["aria-toggle-field-name"],
        },
        baseline
      )
    ).toEqual({
      added: ["button-rounded: label", "label-demo: aria-toggle-field-name"],
      fixed: ["card-plan: color-contrast"],
    })
  })

  it("only judges the snippets that ran", () => {
    expect(
      findNewViolations({ "button-rounded": ["button-name"] }, baseline)
    ).toEqual({
      added: [],
      fixed: [],
    })
  })
})
