import { describe, expect, it } from "vitest"

import {
  normalizeRoleColor,
  roleMaxChroma,
} from "@/registry/fabricator/color-roles"

import { getPrimaryFromPicker, InvalidPickedColorError } from "./picked-color"

describe("getPrimaryFromPicker", () => {
  it("takes the hue and chroma of the picked colour", () => {
    expect(getPrimaryFromPicker("oklch(55.0% 0.120 150.0)")).toEqual(
      normalizeRoleColor("primary", { hue: 150, chroma: 0.12 })
    )
  })

  it("keeps a vivid pick inside what the primary role can hold", () => {
    const primary = getPrimaryFromPicker("oklch(62.8% 0.400 29.2)")
    expect(primary.hue).toBe(29.2)
    expect(primary.chroma).toBe(
      normalizeRoleColor("primary", { hue: 29.2, chroma: 0.4 }).chroma
    )
    expect(primary.chroma).toBeLessThanOrEqual(roleMaxChroma(29.2))
  })

  it("turns a grey into a neutral primary", () => {
    expect(getPrimaryFromPicker("oklch(60.0% 0.000 0.0)").chroma).toBe(0)
  })

  it("throws on anything but an oklch() colour", () => {
    expect(() => getPrimaryFromPicker("#6b97ff")).toThrow(
      InvalidPickedColorError
    )
  })
})
