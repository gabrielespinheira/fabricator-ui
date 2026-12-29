import { describe, expect, it } from "vitest"

import { getAnsiLines, hasAnsi, parseAnsi, stripAnsi } from "./ansi-model"

const e = "\u001B"

describe("parseAnsi", () => {
  it("turns styles into spans and resets them", () => {
    expect(parseAnsi(`${e}[1;31mFAIL${e}[0m cart.test.ts`)).toEqual([
      [{ text: "FAIL", bold: true, color: "red" }, { text: " cart.test.ts" }],
    ])
  })

  it("carries a style over lines and folds bright and exact colours", () => {
    expect(
      parseAnsi(
        `${e}[92mok\nstill${e}[39m ${e}[38;5;196mr${e}[38;2;20;30;220mb`
      )
    ).toEqual([
      [{ text: "ok", color: "green" }],
      [
        { text: "still", color: "green" },
        { text: " " },
        { text: "r", color: "red" },
        { text: "b", color: "blue" },
      ],
    ])
  })

  it("skips a background's numbers", () => {
    expect(parseAnsi(`${e}[48;5;31mx`)).toEqual([[{ text: "x" }]])
  })
})

describe("getAnsiLines", () => {
  it("gives Syntax Highlight one line per printed line", () => {
    const lines = getAnsiLines(`${e}[31mfail${e}[0m\n${e}[1mTests${e}[0m\n`)
    expect(lines).toHaveLength(2)
    expect(lines[0]!.tokens[0]).toMatchObject({
      content: "fail",
      kind: "deleted",
    })
    expect(lines[1]!.tokens[0]!.isStrong).toBe(true)
  })
})

describe("stripAnsi", () => {
  it("leaves no code behind", () => {
    const link = `${e}]8;;https://a.b${e}\\docs${e}]8;;\u0007`
    const text = `${e}[2K${e}[?25l${link}${e}(B${e}7 done\u0007${e}[`
    expect(stripAnsi(text)).toBe("docs done")
  })

  it("keeps a rewritten line's last state, and Windows' line ends", () => {
    expect(stripAnsi("10%\r50%\r100%\r\nDone\r\n")).toBe("100%\nDone\n")
    expect(stripAnsi("50%\r")).toBe("50%")
  })

  it("leaves plain output alone", () => {
    expect(hasAnsi("a\r\nb")).toBe(false)
    expect(stripAnsi("a\r\nb")).toBe("a\r\nb")
  })
})
