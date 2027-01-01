import { describe, expect, it } from "vitest"

import { getMentionName, getMentionTone, splitMentions } from "./mention-model"

const sigils = ["@", "/"]

describe("splitMentions", () => {
  it("marks a sigil and the name after it at the start or after a space", () => {
    expect(splitMentions("Fix @src/app.tsx with /review now", sigils)).toEqual([
      { text: "Fix " },
      { text: "@src/app.tsx", sigil: "@" },
      { text: " with " },
      { text: "/review", sigil: "/" },
      { text: " now" },
    ])
  })

  it("leaves a sigil inside a word or alone", () => {
    expect(splitMentions("mail me@x.com / ok", sigils)).toEqual([
      { text: "mail me@x.com / ok" },
    ])
  })

  it("leaves addresses alone", () => {
    expect(
      splitMentions("See https://acme.dev/review or a/b and x@y.io", sigils)
    ).toEqual([{ text: "See https://acme.dev/review or a/b and x@y.io" }])
  })

  it("joins back into the text exactly", () => {
    const text = "(@a.ts), /b.\n@c  d"
    expect(
      splitMentions(text, sigils)
        .map((segment) => segment.text)
        .join("")
    ).toBe(text)
  })

  it("starts after an opening bracket or quote", () => {
    expect(splitMentions('(see @a.ts) "/review"', sigils)).toEqual([
      { text: "(see " },
      { text: "@a.ts", sigil: "@" },
      { text: ') "' },
      { text: "/review", sigil: "/" },
      { text: '"' },
    ])
  })

  it("leaves the punctuation that ends a sentence out of the name", () => {
    expect(splitMentions("Edited @checkout.ts.", sigils)).toEqual([
      { text: "Edited " },
      { text: "@checkout.ts", sigil: "@" },
      { text: "." },
    ])
  })

  it("marks only the names the predicate knows", () => {
    expect(
      splitMentions("/goal ship /unknown", ["/"], (name) => name === "/goal")
    ).toEqual([{ text: "/goal", sigil: "/" }, { text: " ship /unknown" }])
  })

  it("asks the predicate for the name without its trailing punctuation", () => {
    const asked: string[] = []
    const segments = splitMentions("Run /review, then stop", ["/"], (name) => {
      asked.push(name)
      return name === "/review"
    })
    expect(asked).toEqual(["/review,", "/review"])
    expect(segments).toEqual([
      { text: "Run " },
      { text: "/review", sigil: "/" },
      { text: ", then stop" },
    ])
  })

  it("keeps a known name that ends in punctuation whole", () => {
    expect(
      splitMentions("Use @v1.2. now", ["@"], (name) => name === "@v1.2.")
    ).toEqual([
      { text: "Use " },
      { text: "@v1.2.", sigil: "@" },
      { text: " now" },
    ])
  })

  it("holds a mention still being written at the end", () => {
    expect(splitMentions("Open @check", sigils, undefined, true)).toEqual([
      { text: "Open @check" },
    ])
    expect(
      splitMentions("Open @checkout.ts.", sigils, undefined, true)
    ).toEqual([
      { text: "Open " },
      { text: "@checkout.ts", sigil: "@" },
      { text: "." },
    ])
    expect(
      splitMentions("Open @checkout.ts ", sigils, undefined, true)
    ).toEqual([
      { text: "Open " },
      { text: "@checkout.ts", sigil: "@" },
      { text: " " },
    ])
  })

  it("returns the text whole without sigils", () => {
    expect(splitMentions("@a /b", [])).toEqual([{ text: "@a /b" }])
    expect(splitMentions("a/b.ts", [""])).toEqual([{ text: "a/b.ts" }])
    expect(splitMentions("", sigils)).toEqual([{ text: "" }])
  })

  it("prefers the longest sigil that matches", () => {
    expect(splitMentions("Ask @@team", ["@", "@@"])).toEqual([
      { text: "Ask " },
      { text: "@@team", sigil: "@@" },
    ])
  })
})

describe("getMentionTone", () => {
  it("reads the sigil first, as Chat Input tints it", () => {
    expect(getMentionTone({ sigil: "@", kind: "skill" })).toBe("info")
    expect(getMentionTone({ sigil: "/" })).toBe("skill")
    expect(getMentionTone({ sigil: "$" })).toBe("warning")
    expect(getMentionTone({ sigil: "#" })).toBe("success")
  })

  it("falls back to the kind for a mention without a sigil", () => {
    expect(getMentionTone({ kind: "file" })).toBe("info")
    expect(getMentionTone({ kind: "folder" })).toBe("info")
    expect(getMentionTone({ kind: "skill" })).toBe("skill")
    expect(getMentionTone({ kind: "artifact" })).toBe("warning")
    expect(getMentionTone({ kind: "card" })).toBe("success")
  })

  it("takes the primary role for anything else", () => {
    expect(getMentionTone({ sigil: "%" })).toBe("primary")
    expect(getMentionTone({ kind: "person" })).toBe("primary")
    expect(getMentionTone({})).toBe("primary")
  })
})

describe("splitMentions with an empty sigil", () => {
  const isFile = (name: string) => /^@?(?:\w+\/)+\w+\.ts(?::\d+)?$/.test(name)
  const found = (text: string) =>
    splitMentions(text, ["@", ""], isFile).flatMap(({ text: name, sigil }) =>
      sigil === undefined ? [] : [[sigil, name]]
    )

  it("finds a name that has none, less the punctuation around it", () => {
    expect(found("Read src/cart.ts:12, then (lib/totals.ts).")).toEqual([
      ["", "src/cart.ts:12"],
      ["", "lib/totals.ts"],
    ])
  })

  it("still finds a sigil, and one inside a word that names nothing", () => {
    expect(found("Open @src/cart.ts or see(@lib/totals.ts)")).toEqual([
      ["@", "@src/cart.ts"],
      ["@", "@lib/totals.ts"],
    ])
  })

  it("joins back into the text", () => {
    const text = "A word, src/cart.ts, and more (words)."
    expect(
      splitMentions(text, ["@", ""], isFile)
        .map((segment) => segment.text)
        .join("")
    ).toBe(text)
  })
})

describe("getMentionName", () => {
  it("drops the sigil", () => {
    expect(getMentionName("@checkout.ts")).toEqual({
      sigil: "@",
      name: "checkout.ts",
    })
    expect(getMentionName("/review", ["/"])).toEqual({
      sigil: "/",
      name: "review",
    })
  })

  it("keeps a label without a sigil whole", () => {
    expect(getMentionName("src/app.tsx")).toEqual({ name: "src/app.tsx" })
    expect(getMentionName("@")).toEqual({ name: "@" })
  })
})
