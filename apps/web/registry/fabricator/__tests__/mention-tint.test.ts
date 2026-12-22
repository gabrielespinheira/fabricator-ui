import { readFileSync } from "node:fs"
import path from "node:path"
import { describe, expect, it } from "vitest"

// The web app's folder, so the test runs from any working directory.
const WEB = path.resolve(import.meta.dirname, "../../..")

// A mention looks the same typed and sent: Chat Input tints it by its sigil,
// Message by the tone `getMentionTone` reads from that sigil. Both style maps
// write the tints themselves, so this holds them equal. Chat Input rings its
// chips (padding would move the text off its caret); Message pads them, so
// rings are left out.

const STYLES = path.join(WEB, "registry/styles/fabricator")

function getClasses(file: string, placeholder: string) {
  const css = readFileSync(path.join(STYLES, file), "utf8")
  const rule = css.match(
    new RegExp(`\\.${placeholder}\\s*\\{\\s*@apply ([^;]*);`)
  )?.[1]
  if (!rule) throw new Error(`${placeholder} has no rule in ${file}`)
  return rule.split(/\s+/)
}

const isRing = (name: string) => /(^|:)ring-/.test(name)

function getVariant(classes: string[], prefix: string) {
  return classes
    .filter((name) => name.startsWith(prefix))
    .map((name) => name.slice(prefix.length))
    .filter((name) => !isRing(name))
    .sort()
}

const composer = getClasses("chat-input.css", "cn-chat-input-mention")
const sent = getClasses("message.css", "cn-message-mention")

describe("mention tints", () => {
  it.each([
    ["@", "info"],
    ["/", "skill"],
    ["$", "warning"],
    ["#", "success"],
  ])("tints a sent %s mention as Chat Input does", (sigil, tone) => {
    const typed = getVariant(composer, `data-[sigil='${sigil}']:`)
    expect(typed.length).toBeGreaterThan(0)
    expect(getVariant(sent, `data-[tone=${tone}]:`)).toEqual(typed)
  })

  it("shares the chip's shape and its primary tint", () => {
    const base = composer.filter(
      (name) => !name.startsWith("data-") && !isRing(name)
    )
    for (const name of base) expect(sent).toContain(name)
  })
})
