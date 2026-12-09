import { describe, expect, it } from "vitest"

import { prepareStreamingMarkdown } from "./markdown-stream"

describe("prepareStreamingMarkdown", () => {
  it("leaves finished text alone", () => {
    const text = "# Title\n\nA **bold** word and `code`.\n\n- one\n- two"
    expect(prepareStreamingMarkdown(text)).toBe(text)
  })

  it("closes an open code fence so it shows as code", () => {
    expect(prepareStreamingMarkdown("Run:\n\n```bash\nbun test")).toBe(
      "Run:\n\n```bash\nbun test\n```"
    )
    expect(prepareStreamingMarkdown("~~~\nx")).toBe("~~~\nx\n~~~")
  })

  it("leaves markers inside a code fence alone", () => {
    expect(prepareStreamingMarkdown("```\n**a\n[b")).toBe("```\n**a\n[b\n```")
  })

  it("hides an emphasis marker that hasn't closed yet", () => {
    expect(prepareStreamingMarkdown("A **bold wo")).toBe("A bold wo")
    expect(prepareStreamingMarkdown("A ~~gone")).toBe("A gone")
    expect(prepareStreamingMarkdown("Run `bun te")).toBe("Run bun te")
    expect(prepareStreamingMarkdown("An *it")).toBe("An it")
  })

  it("keeps a list marker's star", () => {
    expect(prepareStreamingMarkdown("* item *it")).toBe("* item it")
    expect(prepareStreamingMarkdown("* item")).toBe("* item")
  })

  it("shows a half-written link as its text", () => {
    expect(prepareStreamingMarkdown("See [the docs](https://exa")).toBe(
      "See the docs"
    )
    expect(prepareStreamingMarkdown("See [the do")).toBe("See the do")
    expect(prepareStreamingMarkdown("See [a](b) and [c](d)")).toBe(
      "See [a](b) and [c](d)"
    )
  })

  it("holds a table back until its delimiter row arrives", () => {
    expect(prepareStreamingMarkdown("Plans:\n\n| Plan | Price |")).toBe(
      "Plans:"
    )
    expect(
      prepareStreamingMarkdown("| Plan | Price |\n| --- | --- |\n| Pro | 1")
    ).toBe("| Plan | Price |\n| --- | --- |")
    expect(
      prepareStreamingMarkdown("| Plan | Price |\n| --- | --- |\n| Pro | 12 |")
    ).toBe("| Plan | Price |\n| --- | --- |\n| Pro | 12 |")
  })

  it("drops a lone list or heading marker at the end", () => {
    expect(prepareStreamingMarkdown("- one\n- ")).toBe("- one")
    expect(prepareStreamingMarkdown("Intro\n\n1.")).toBe("Intro")
    expect(prepareStreamingMarkdown("Intro\n\n##")).toBe("Intro")
  })

  it("hides a citation marker until it closes", () => {
    expect(prepareStreamingMarkdown("Claim [^1")).toBe("Claim")
    expect(prepareStreamingMarkdown("Claim 【1")).toBe("Claim")
    expect(prepareStreamingMarkdown("Claim [1")).toBe("Claim")
    expect(prepareStreamingMarkdown("Claim [1]")).toBe("Claim [1]")
  })
})
