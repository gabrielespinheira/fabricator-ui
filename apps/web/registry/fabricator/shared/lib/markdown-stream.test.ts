import { readdirSync, readFileSync } from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"

import type { EditorBlock } from "./editor-model"
import { parseMarkdown, parseMarkdownSections } from "./markdown-parse"
import {
  advanceReveal,
  createMarkdownBlockCache,
  findRestart,
  getRevealLimit,
  prepareStreamingMarkdown,
} from "./markdown-stream"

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

// A block without the id a parse stamps on it.
function getDrawn(blocks: readonly EditorBlock[]) {
  return blocks.map(({ id: _id, ...drawn }) => drawn)
}

const HERE = path.dirname(fileURLToPath(import.meta.url))
const FIXTURES = path.join(HERE, "__fixtures__", "markdown")
const PLANS = path.resolve(HERE, "../../../../../../docs/plans")

function readFolder(folder: string) {
  return readdirSync(folder)
    .filter((name) => name.endsWith(".md"))
    .map((name) => ({
      name,
      source: readFileSync(path.join(folder, name), "utf8"),
    }))
}

const REPLY = Array.from(
  { length: 4 },
  (_, index) => `## Step ${index}

The handler takes a **request** and returns a \`Response\`, see [the docs](https://example.com/${index}).

- Parse the body
  - A nested point
- Look the session up

1. First
2. Second

\`\`\`ts title="handler.ts"
export function handle(request: Request) {

  return new Response("ok")
}
\`\`\`

> A quote that ends here.

| Stage | Time |
| --- | ---: |
| Parse | ${index} ms |

***

Closing words for step ${index}.

`
).join("")

describe("parseMarkdownSections", () => {
  function getSectionTexts(text: string) {
    const { sections } = parseMarkdownSections(text)
    return sections.map((section, index) =>
      text.slice(section.offset, sections[index + 1]?.offset)
    )
  }

  it("starts a section at every top-level block after a blank line", () => {
    expect(getSectionTexts("One.\n\nTwo.\n\nThree.\n")).toEqual([
      "One.",
      "\n\nTwo.",
      "\n\nThree.\n",
    ])
  })

  it("covers the whole text", () => {
    const texts = getSectionTexts(REPLY)
    expect(texts.join("")).toBe(REPLY)
    expect(texts.length).toBeGreaterThan(20)
  })

  it("waits for a section's first line to end", () => {
    expect(parseMarkdownSections("One.\n\nTwo.").sections).toHaveLength(1)
  })

  it("keeps a code fence whole across its blank lines", () => {
    const code = "```ts\nconst a = 1\n\nconst b = 2\n```\n\nAfter.\n"
    expect(getSectionTexts(code)).toEqual([
      "```ts\nconst a = 1\n\nconst b = 2\n```",
      "\n\nAfter.\n",
    ])
  })

  it("keeps a list whole, with the items after a blank line", () => {
    const list = "- one\n\n- two\n\n  still two\n\nAfter.\n"
    expect(getSectionTexts(list)).toEqual([
      "- one\n\n- two\n\n  still two",
      "\n\nAfter.\n",
    ])
  })

  it("does not cut a table from the paragraph it splits off", () => {
    const table = "Before.\n\nIntro\n| a |\n| - |\n| 1 |\n\nAfter.\n"
    expect(getSectionTexts(table)).toEqual([
      "Before.",
      "\n\nIntro\n| a |\n| - |\n| 1 |",
      "\n\nAfter.\n",
    ])
  })

  it("starts after the frontmatter", () => {
    const text = "---\ntitle: A\n---\n\nBody.\n\nMore.\n"
    expect(getSectionTexts(text)).toEqual(["\nBody.", "\n\nMore.\n"])
  })

  it.each([
    [
      "a link definition",
      "See [docs].\n\nMore.\n\n[docs]: https://example.com\n",
    ],
    ["a footnote", "A claim.[^1]\n\nMore.\n\n[^1]: The source.\n"],
    ["frontmatter still open", "---\ntitle: A\n\nBody.\n\nMore.\n"],
  ])("has no sections in a text with %s", (_, text) => {
    expect(parseMarkdownSections(text).sections).toEqual([])
  })

  it("reads the text from a section as the whole parse does", () => {
    const whole = parseMarkdownSections(REPLY)
    for (const section of whole.sections) {
      const tail = parseMarkdownSections(REPLY, { from: section.offset })
      expect(getDrawn(tail.blocks)).toEqual(
        getDrawn(whole.blocks.slice(section.blockCount))
      )
    }
  })
})

describe("findRestart", () => {
  const text = "One.\n\nTwo.\n\nThree.\n"
  const { sections } = parseMarkdownSections(text)

  it("starts again at the last section the new text left alone", () => {
    expect(findRestart(sections, text, `${text}\nFour.`)).toEqual(sections[2])
    expect(findRestart(sections, text, "One.\n\nTwo.\n\nThr")).toEqual(
      sections[1]
    )
  })

  it("starts at the top when the first block changed", () => {
    expect(findRestart(sections, text, "Other.")).toBeUndefined()
    expect(findRestart(sections, text, "One.\n\nT")).toBeUndefined()
  })
})

describe("createMarkdownBlockCache", () => {
  const texts = [
    { name: "a reply", source: REPLY, step: 23 },
    ...readFolder(FIXTURES).map((file) => ({ ...file, step: 29 })),
    ...readFolder(FIXTURES).map((file) => ({
      name: `${file.name} (CRLF)`,
      source: file.source.replace(/\r?\n/g, "\r\n"),
      step: 31,
    })),
    ...readFolder(PLANS).map((file) => ({ ...file, step: 1499 })),
  ]

  it.each(texts)(
    "draws $name as a whole parse does, at every cut",
    ({ source, step }) => {
      const cache = createMarkdownBlockCache()
      for (let length = step; length < source.length + step; length += step) {
        const text = prepareStreamingMarkdown(source.slice(0, length))
        expect(getDrawn(cache.parse(text))).toEqual(
          getDrawn(parseMarkdown(text).blocks)
        )
      }
      expect(getDrawn(createMarkdownBlockCache().parse(source))).toEqual(
        getDrawn(parseMarkdown(source).blocks)
      )
    }
  )

  it("keeps the blocks that did not change", () => {
    const cache = createMarkdownBlockCache()
    const before = cache.parse(REPLY.slice(0, 900))
    const after = cache.parse(REPLY.slice(0, 1400))
    const kept = before.filter((block, index) => after[index] === block)
    expect(before.length).toBeGreaterThan(8)
    // Everything but the end, which was still being written.
    expect(kept.length).toBeGreaterThanOrEqual(before.length - 2)
  })

  it("keeps the blocks of a text with extra syntax", () => {
    const cache = createMarkdownBlockCache()
    const syntax = [{ parseBlock: () => null }]
    const before = cache.parse("One.\n\nTwo.\n", { syntax })
    const after = cache.parse("One.\n\nTwo.\n\nThree.\n", { syntax })
    expect(after.slice(0, 2)).toEqual(before)
    expect(after[0]).toBe(before[0])
    expect(getDrawn(after)).toEqual(
      getDrawn(parseMarkdown("One.\n\nTwo.\n\nThree.\n", { syntax }).blocks)
    )
  })

  it("returns the same blocks for the same text", () => {
    const cache = createMarkdownBlockCache()
    expect(cache.parse(REPLY)).toBe(cache.parse(REPLY))
  })
})

describe("the steady reveal", () => {
  /** Frames of `seconds` until the reveal stops moving; the texts shown. */
  function play(text: string, streaming: boolean, seconds = 1 / 60) {
    let state = { position: 0, shown: 0 }
    const shown: string[] = []
    for (let frame = 0; frame < 600; frame++) {
      const next = advanceReveal(state, text, streaming, seconds)
      if (next.shown !== state.shown) shown.push(text.slice(0, next.shown))
      if (next.shown === state.shown && next.position === state.position) break
      state = next
    }
    return { state, shown }
  }

  it("holds a word still being written until something follows it", () => {
    expect(getRevealLimit("Take tram 15 fr", true)).toBe("Take tram 15".length)
    expect(getRevealLimit("Take tram 15 ", true)).toBe("Take tram 15".length)
    expect(getRevealLimit("Take tram 15 fr", false)).toBe(
      "Take tram 15 fr".length
    )
    expect(getRevealLimit("Take", true)).toBe(0)
  })

  it("only ever shows whole words", () => {
    const text = "Start at the Sé Cathedral and walk uphill. "
    for (const shown of play(text, true).shown) {
      expect(text[shown.length] ?? " ").toMatch(/\s/)
    }
  })

  it("flows a burst out over several frames, then catches up", () => {
    const text = "Sintra is cooler than Lisbon. Bring a layer, even in summer. "
    const { state, shown } = play(text, true)
    expect(shown.length).toBeGreaterThan(4)
    expect(state.shown).toBe(text.trimEnd().length)
    // About a quarter second behind: done well within a second at 60fps.
    expect(play(text, true).shown.length).toBeLessThan(60)
  })

  it("shows the rest once the stream ends", () => {
    expect(play("Back by 19:00", false).state.shown).toBe(
      "Back by 19:00".length
    )
  })

  it("never goes back over what it showed", () => {
    const state = advanceReveal(
      { position: 10, shown: 12 },
      "Back by 19:00 for",
      true,
      1 / 60
    )
    expect(state.shown).toBeGreaterThanOrEqual(12)
  })
})
