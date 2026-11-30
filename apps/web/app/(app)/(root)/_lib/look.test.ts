import { describe, expect, it } from "vitest"

import {
  normalizeRoleColor,
  roleMaxChroma,
} from "@/registry/fabricator/color-roles"

import {
  getPreviewDevice,
  getPrimaryFromPicker,
  InvalidPickedColorError,
  isPreviewDeviceId,
} from "./look"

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

describe("getPreviewDevice", () => {
  it("lays a desktop screen out at 1280px in its window", () => {
    expect(getPreviewDevice("mac")).toMatchObject({
      variant: "safari",
      viewport: 1280,
    })
    expect(getPreviewDevice("windows")).toMatchObject({
      variant: "windows",
      viewport: 1280,
    })
  })

  it("lays a handheld screen out at the device's own width", () => {
    expect(getPreviewDevice("ipad")).toMatchObject({
      variant: "ipad",
      viewport: 1180,
    })
    expect(getPreviewDevice("iphone")).toMatchObject({
      variant: "iphone",
      viewport: 402,
    })
    expect(getPreviewDevice("android")).toMatchObject({
      variant: "android",
      viewport: 412,
    })
  })

  it("knows only the listed devices", () => {
    expect(isPreviewDeviceId("iphone")).toBe(true)
    expect(isPreviewDeviceId("watch")).toBe(false)
  })
})
