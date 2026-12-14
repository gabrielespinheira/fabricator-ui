import { describe, expect, it } from "vitest"

import { getAvatarTooltipProps, getInitials } from "./avatar-model"

describe("getInitials", () => {
  it("takes the first letters of the first and last names", () => {
    expect(getInitials("Ada Lovelace")).toBe("AL")
    expect(getInitials("Ada King Lovelace")).toBe("AL")
  })

  it("takes one letter from a single name", () => {
    expect(getInitials("Ada")).toBe("A")
    expect(getInitials("Mary-Jane")).toBe("M")
  })

  it("capitalises lower-case names", () => {
    expect(getInitials("ada lovelace")).toBe("AL")
    expect(getInitials("élodie ørsted")).toBe("ÉØ")
  })

  it("reads handles and email addresses by their name", () => {
    expect(getInitials("@gabrielespinheira")).toBe("G")
    expect(getInitials("ada@example.com")).toBe("A")
  })

  it("skips notes in brackets and stray punctuation", () => {
    expect(getInitials("Ada Lovelace (you)")).toBe("AL")
    expect(getInitials("  “Ada”   Lovelace  ")).toBe("AL")
    expect(getInitials("Ada Lovelace [admin]")).toBe("AL")
  })

  it("keeps a whole character outside the Basic Multilingual Plane", () => {
    expect(getInitials("𝒜da Lovelace")).toBe("𝒜L")
  })

  it("returns nothing when no letter or number is left", () => {
    expect(getInitials(undefined)).toBe("")
    expect(getInitials("")).toBe("")
    expect(getInitials("   ")).toBe("")
    expect(getInitials("— ?")).toBe("")
  })
})

// What a component passes: plain objects are content props, anything else is
// content. React's elements are told apart by the component itself.
type Props = { children?: unknown; side?: "top" | "bottom" }
const isProps = (value: unknown): value is Props =>
  typeof value === "object" &&
  value !== null &&
  !Array.isArray(value) &&
  !("$$typeof" in value)

describe("getAvatarTooltipProps", () => {
  it("is nothing without a tooltip", () => {
    expect(getAvatarTooltipProps(undefined, "Ada", isProps)).toBeUndefined()
    expect(getAvatarTooltipProps(false, "Ada", isProps)).toBeUndefined()
    expect(getAvatarTooltipProps(null, "Ada", isProps)).toBeUndefined()
    expect(getAvatarTooltipProps("", "Ada", isProps)).toBeUndefined()
  })

  it("shows a string or a node as the tooltip's content", () => {
    expect(getAvatarTooltipProps("Ada Lovelace", undefined, isProps)).toEqual({
      children: "Ada Lovelace",
    })
    const node = { $$typeof: Symbol.for("react.element"), props: {} }
    expect(getAvatarTooltipProps(node, undefined, isProps)).toEqual({
      children: node,
    })
    expect(getAvatarTooltipProps(["Ada", "!"], undefined, isProps)).toEqual({
      children: ["Ada", "!"],
    })
  })

  it("shows the alt text for `true`, and nothing without one", () => {
    expect(getAvatarTooltipProps(true, "Ada Lovelace", isProps)).toEqual({
      children: "Ada Lovelace",
    })
    expect(getAvatarTooltipProps(true, undefined, isProps)).toBeUndefined()
    expect(getAvatarTooltipProps(true, "", isProps)).toBeUndefined()
  })

  it("passes an object of content props through", () => {
    const props: Props = { children: "Ada", side: "bottom" }
    expect(getAvatarTooltipProps(props, "Ada Lovelace", isProps)).toBe(props)
  })

  it("fills an object's missing content from the alt text", () => {
    expect(
      getAvatarTooltipProps<string, Props>({ side: "bottom" }, "Ada", isProps)
    ).toEqual({ side: "bottom", children: "Ada" })
  })
})
