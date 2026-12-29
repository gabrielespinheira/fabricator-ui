import { ChangeSet, Text } from "@codemirror/state"
import { describe, expect, it } from "vitest"

import { createDraft } from "./code-editor-draft"

const toText = (text: string) => Text.of(text.split("\n"))

describe("a new version of a file as it's written", () => {
  const base = "one\ntwo\nthree\nfour\n"
  const write = (text: string) =>
    createDraft(toText(base))(text).text.toString()

  it("is the file until a line is done", () => {
    expect(write("")).toBe(base)
    expect(write("on")).toBe(base)
  })

  it("keeps the lines it hasn't reached", () => {
    expect(write("one\nTWO\n")).toBe("one\nTWO\ntwo\nthree\nfour\n")
    // Past one that is the same, what changed before it is known.
    expect(write("one\nTWO\nthree\nfo")).toBe("one\nTWO\nthree\nfour\n")
  })

  it("is what was written once all of it is", () => {
    expect(write("one\nthree\nfour\nfive\nx")).toBe("one\nthree\nfour\nfive\n")
  })

  it("keeps the rest when a line like the file's last is written", () => {
    const draft = createDraft(toText("a {\n}\nb {\n}"))
    expect(draft("a {\n  1\n}\n").text.toString()).toBe("a {\n  1\n}\nb {\n}")
  })

  it("goes from one text to the next by its changes, a piece at a time", () => {
    let seed = 5
    const random = (limit: number) => {
      seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648
      return Math.floor((seed / 2_147_483_648) * limit)
    }
    let longest = 0
    for (let turn = 0; turn < 40; turn += 1) {
      const lines = Array.from({ length: random(300) }, (_, index) =>
        random(4) === 0 ? "}" : `line ${index}`
      )
      const target = lines.flatMap((line, index) =>
        index % 40 === 11 ? [] : index % 23 === 7 ? [`${line}!`, "new"] : [line]
      )
      const file = lines.join("\n")
      const whole = `${target.join("\n")}\n`
      const draft = createDraft(toText(file))
      let last = toText(file)
      for (let at = 0; at <= whole.length;) {
        const { text, change } = draft(whole.slice(0, at))
        if (change) {
          last = ChangeSet.of(change, last.length).apply(last)
          longest = Math.max(longest, change.to - change.from)
        }
        expect(last.eq(text)).toBe(true)
        const done = whole.slice(0, whole.lastIndexOf("\n", at - 1) + 1)
        const now = text.toString()
        // What's written, then lines of the file as they are.
        const isWritten = now.startsWith(done) || `${now}\n` === done
        expect(isWritten).toBe(true)
        expect(`\n${file}`.endsWith(now.slice(done.length))).toBe(true)
        if (at === whole.length) break
        at = Math.min(whole.length, at + 1 + random(60))
      }
      expect(`${last.toString()}\n`.startsWith(whole)).toBe(true)
    }
    expect(longest).toBeLessThan(3000)
  })
})
