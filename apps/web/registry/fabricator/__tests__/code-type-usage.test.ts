import { readdirSync, readFileSync } from "node:fs"
import path from "node:path"
import { describe, expect, it } from "vitest"

// The web app's folder, so the test runs from any working directory.
const WEB = path.resolve(import.meta.dirname, "../../..")

// All code looks the same because it shares one rule: `font-mono type-code` on
// the web (foundations.ts), and on React Native its three parts, the two
// --type-code-* variables and `font-medium`. A size, a line, a weight or
// tracking written beside it is how one block drifts from the others.

type Rule = { name: string; classes: string[] }

function readRules(folder: string): Rule[] {
  const styles = path.join(WEB, "registry/styles", folder)
  return readdirSync(styles)
    .filter((file) => file.endsWith(".css"))
    .flatMap((file) =>
      Array.from(
        readFileSync(path.join(styles, file), "utf8").matchAll(
          /\.(cn-[\w-]+)\s*\{\s*@apply ([^;]+);/g
        ),
        ([, name = "", classes = ""]) => ({
          name,
          classes: classes.split(/\s+/),
        })
      )
    )
}

const SIZE = "text-(length:--type-code-size)"
const LEADING = "leading-(--type-code-leading)"
const WEIGHT = "font-medium"
const SETS_TYPE =
  /^(?:text-\(length:|text-\[length:|text-\[\d|leading-|tracking-|font-(?!mono$))/

// A sans note that stands in for the first line of code, at its height.
const NOT_CODE = new Set([
  "cn-tool-call-output-waiting",
  "cn-tool-call-output-waiting-text",
])

describe("code type", () => {
  it("is type-code alone wherever the web sets code", () => {
    const rules = readRules("fabricator")
    const code = rules.filter(({ classes }) => classes.includes("type-code"))
    expect(code.map(({ name }) => name).sort()).toEqual([
      "cn-chain-of-thought-request-target",
      "cn-code-editor-frame",
      "cn-editor-code-pre",
      "cn-file-diff-content",
      "cn-markdown-raw-block",
      "cn-syntax-highlight-content",
      "cn-tool-approval-tool",
      "cn-tool-call-argument-value",
      "cn-tool-result-tree",
    ])
    for (const { name, classes } of code) {
      expect(classes, name).toContain("font-mono")
      expect(
        classes.filter((entry) => SETS_TYPE.test(entry)),
        name
      ).toEqual([])
    }
    const byHand = rules.filter(
      ({ name, classes }) =>
        !NOT_CODE.has(name) &&
        classes.some((entry) => entry.includes("--type-code-"))
    )
    expect(byHand).toEqual([])
  })

  it("takes the same size, line and weight on React Native", () => {
    const rules = readRules("native")
    const code = rules.filter(
      ({ name, classes }) => !NOT_CODE.has(name) && classes.includes(SIZE)
    )
    expect(code.map(({ name }) => name).sort()).toEqual([
      "cn-chain-of-thought-request-target",
      "cn-code-editor-type",
      "cn-file-diff-content-text",
      "cn-markdown-raw-block-text",
      "cn-syntax-highlight-content-text",
      "cn-tool-approval-tool",
      "cn-tool-call-argument-value",
      "cn-tool-result-node-text",
      "cn-tool-result-toggle",
    ])
    for (const { name, classes } of code) {
      expect(classes.filter((entry) => SETS_TYPE.test(entry)).sort()).toEqual(
        [WEIGHT, LEADING, SIZE].sort()
      )
      expect(classes, name).toContain("font-mono")
    }
    // A variant of its own size is what made a well smaller than a panel.
    expect(
      rules.filter(({ name }) =>
        name.startsWith("cn-syntax-highlight-content-text-")
      )
    ).toEqual([])
  })

  // 600 barely stands out from code's 500.
  it("draws bold tokens at 700 and no other weight", () => {
    for (const folder of ["fabricator", "native"]) {
      const weights = readRules(folder)
        .filter(({ name }) => name.startsWith("cn-syntax-highlight-token-"))
        .flatMap(({ name, classes }) =>
          classes
            .filter((entry) => entry.startsWith("font-"))
            .map((entry) => `${name} ${entry}`)
        )
      expect(weights.sort(), folder).toEqual([
        "cn-syntax-highlight-token-heading font-bold",
        "cn-syntax-highlight-token-strong font-bold",
      ])
    }
  })

  it("pads a well the same in every component", () => {
    const pads = {
      "cn-markdown-raw-block": ["px-(--density-16)", "py-(--density-10)"],
      "cn-tool-result-tree": ["px-(--density-16)", "py-(--density-10)"],
    }
    for (const folder of ["fabricator", "native"]) {
      const rules = readRules(folder)
      for (const [name, padding] of Object.entries(pads)) {
        const classes = rules.find((rule) => rule.name === name)?.classes
        expect(classes, `${folder} ${name}`).toEqual(
          expect.arrayContaining(padding)
        )
      }
    }
  })
})
