import { createHighlighter } from "shiki"
import { describe, expect, it, vi } from "vitest"

import { findFileLanguage, loadLanguage } from "./code-editor-languages"
import { createTextMateHighlighter } from "./code-editor-textmate"

const highlighter = createTextMateHighlighter(() =>
  createHighlighter({ themes: [], langs: [] })
)

/** The kinds of a file's words: `{ User: "type" }`, the first of each. */
async function read(language: string, code: string) {
  const reader = await highlighter.load(language)
  let state = reader.start
  const kinds: Record<string, string> = {}
  for (const line of code.split("\n")) {
    const { tokens, next } = reader.read(line, state)
    state = next
    for (const { from, to, kind } of tokens) {
      kinds[line.slice(from, to).trim()] ??= kind
    }
  }
  return kinds
}

describe("findFileLanguage", () => {
  it("knows a file by its name", () => {
    const names = ["App.vue", "a.less", "a.svelte", "a.astro", "schema.prisma"]
    expect(names.map((name) => findFileLanguage(name))).toEqual([
      "vue",
      "less",
      "svelte",
      "astro",
      "prisma",
    ])
    expect(findFileLanguage("main.zig")).toBe(null)
    const zig = {
      reads: (name: string) => name === "zig",
      load: highlighter.load,
    }
    expect(findFileLanguage("main.zig", zig)).toBe("zig")
  })

  it("names one it can't colour, and still comments in it", async () => {
    const { label, language } = await loadLanguage("prisma")
    expect([label, language]).toEqual(["Prisma", null])
    expect((await loadLanguage("prisma", highlighter)).label).toBe("Prisma")
    expect((await loadLanguage("nothing")).label).toBe("Plain text")
  })
})

describe("createTextMateHighlighter", () => {
  it("answers for the languages the editor has no grammar for", () => {
    expect(["svelte", "astro", "prisma", "fish"].every(highlighter.reads)).toBe(
      true
    )
    expect(highlighter.reads("typescript")).toBe(false)
    const own = createTextMateHighlighter(
      async () => createHighlighter({ themes: [], langs: [] }),
      {
        languages: ["zig"],
      }
    )
    expect([own.reads("zig"), own.reads("svelte")]).toEqual([true, false])
  })

  it("reads Svelte", async () => {
    const kinds = await read(
      "svelte",
      `<script lang="ts">
  let count: number = $state(0)
</script>
<!-- a counter -->
{#if count > 1}
  <button class="wide">{count}</button>
{/if}
<Card />`
    )
    expect(kinds).toMatchObject({
      let: "keyword",
      number: "type",
      state: "function",
      "0": "constant",
      if: "keyword",
      button: "tag",
      class: "attribute",
      wide: "string",
    })
    expect(kinds["count"]).not.toBe("string")
  })

  it("reads a line whole when compiling its grammar used up the time", async () => {
    const slow = createTextMateHighlighter(() =>
      createHighlighter({ themes: [], langs: [] })
    )
    const reader = await slow.load("svelte")
    const getNow = Date.now
    // The first pattern takes a second, as on a busy computer.
    let looks = 0
    const clock = vi.spyOn(Date, "now").mockImplementation(() => {
      looks += 1
      return getNow() + (looks > 1 ? 1000 : 0)
    })
    const { next } = reader.read('<script lang="ts">', reader.start)
    clock.mockRestore()
    const { tokens } = reader.read("let count = 0", next)
    expect(tokens[0]).toMatchObject({ from: 0, to: 3, kind: "keyword" })
  })

  it("reads Astro", async () => {
    const kinds = await read(
      "astro",
      `---
import Layout from "../Layout.astro"
const { title } = Astro.props
---
<h1 class="big">{title}</h1>`
    )
    expect(kinds).toMatchObject({
      import: "keyword",
      const: "keyword",
      h1: "tag",
      class: "attribute",
      big: "string",
    })
  })

  it("reads Prisma", async () => {
    const kinds = await read(
      "prisma",
      `// A person
model User {
  id    Int    @id @default(autoincrement())
  email String @unique
}`
    )
    expect(kinds).toMatchObject({
      model: "keyword",
      User: "type",
      Int: "type",
      String: "type",
    })
    expect(
      Object.entries(kinds).find(([text]) => text.includes("person"))?.[1]
    ).toBe("comment")
  })

  it("reads fish", async () => {
    const kinds = await read(
      "fish",
      `function greet
  echo "hello $argv" # a comment
end`
    )
    expect(kinds).toMatchObject({
      function: "keyword",
      echo: "function",
      argv: "variable",
      hello: "string",
    })
    expect(
      Object.entries(kinds).find(([text]) => text.includes("a comment"))?.[1]
    ).toBe("comment")
  })

  it("carries a comment from one line to the next", async () => {
    const reader = await highlighter.load("svelte")
    const first = reader.read("<!-- one", reader.start)
    const second = reader.read("two -->", first.next)
    expect(second.tokens[0]?.kind).toBe("comment")
    expect(reader.isSame(first.next, reader.start)).toBe(false)
    expect(
      reader.isSame(first.next, reader.read("<!-- one", reader.start).next)
    ).toBe(true)
  })
})
