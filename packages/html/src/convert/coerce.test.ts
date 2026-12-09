import { describe, expect, it } from "vitest"

import { coerceAttribute, parseStyle } from "./coerce"

describe("coerceAttribute", () => {
  it("passes unknown props through as text", () => {
    expect(coerceAttribute("hello", undefined)).toEqual({
      ok: true,
      value: "hello",
    })
  })

  it.each([
    ["", true],
    ["true", true],
    ["false", false],
  ])("reads boolean %j as %s", (text, value) => {
    expect(coerceAttribute(text, { kind: "boolean" })).toEqual({
      ok: true,
      value,
    })
  })

  it("reports a bad boolean and treats presence as true", () => {
    expect(coerceAttribute("yes", { kind: "boolean" })).toMatchObject({
      ok: false,
      value: true,
    })
  })

  it("parses numbers and rejects text", () => {
    expect(coerceAttribute("42.5", { kind: "number" })).toEqual({
      ok: true,
      value: 42.5,
    })
    expect(coerceAttribute("", { kind: "number" }).ok).toBe(false)
    expect(coerceAttribute("ten", { kind: "number" }).ok).toBe(false)
  })

  it("checks enums and names the allowed values", () => {
    const spec = { kind: "enum", values: ["default", "outline"] } as const
    expect(coerceAttribute("outline", spec)).toEqual({
      ok: true,
      value: "outline",
    })
    const bad = coerceAttribute("outlined", spec)
    expect(bad.ok).toBe(false)
    expect(!bad.ok && bad.problem).toContain('"outline"')
  })

  it("reads booleans in a mixed enum such as checked or indeterminate", () => {
    const spec = {
      kind: "enum",
      values: ["false", "indeterminate", "true"],
    } as const
    expect(coerceAttribute("", spec)).toEqual({ ok: true, value: true })
    expect(coerceAttribute("false", spec)).toEqual({ ok: true, value: false })
    expect(coerceAttribute("indeterminate", spec)).toEqual({
      ok: true,
      value: "indeterminate",
    })
  })

  it("parses JSON and reports a syntax error", () => {
    expect(coerceAttribute('[{"a":1}]', { kind: "json" })).toEqual({
      ok: true,
      value: [{ a: 1 }],
    })
    expect(coerceAttribute("[{a:1}]", { kind: "json" }).ok).toBe(false)
  })

  it("refuses functions", () => {
    expect(coerceAttribute("alert(1)", { kind: "function" })).toMatchObject({
      ok: false,
    })
  })
})

describe("parseStyle", () => {
  it("camel-cases properties and keeps custom properties", () => {
    expect(parseStyle("max-width: 20rem; --gap:4px;; color:")).toEqual({
      maxWidth: "20rem",
      "--gap": "4px",
    })
  })
})
