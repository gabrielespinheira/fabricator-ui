import { describe, expect, it } from "vitest"

import { DENSITIES, DENSITY_NAMES } from "@/registry/fabricator/density"
import {
  getNativeRadii,
  getNestedRadius,
  getRoleRadius,
  getWrappingRadius,
  POPUP_INSET,
  RADIUS_BASE_CSS,
  RADIUS_ROLE_VARS,
  RADIUS_ROLES,
  RADIUS_SIZES,
  RADIUS_SWITCH_CSS,
  SIZE_RADII,
  SQUIRCLE_CORNER_SCALE,
  toRadiusVars,
} from "@/registry/fabricator/radius"

const controlHeight = (density: (typeof DENSITY_NAMES)[number]) =>
  DENSITIES[density].space[36]

describe("radius sizes", () => {
  it("define every role in every size", () => {
    for (const size of RADIUS_SIZES) {
      expect(Object.keys(SIZE_RADII[size]).sort()).toEqual(
        [...RADIUS_ROLES].sort()
      )
    }
  })

  it("keep Medium on the corners of the Squircle it replaced", () => {
    const medium = (role: (typeof RADIUS_ROLES)[number]) =>
      getRoleRadius("medium", role, 36)
    expect(RADIUS_ROLES.map(medium)).toEqual([9, 14, 20, 5, 20])
  })

  it("grow every role from one size to the next", () => {
    for (const role of RADIUS_ROLES) {
      const radii = RADIUS_SIZES.map((size) => getRoleRadius(size, role, 36))
      expect(radii).toEqual([...new Set(radii)].sort((a, b) => a - b))
    }
  })

  it("scale control corners with the control height", () => {
    for (const size of RADIUS_SIZES) {
      const [compact, normal, spacious] = DENSITY_NAMES.map((density) =>
        getRoleRadius(size, "control", controlHeight(density))
      )
      expect(compact).toBeLessThan(normal)
      expect(normal).toBeLessThan(spacious)
    }
  })

  it("never round a control past half its height, drawn as a squircle", () => {
    for (const size of RADIUS_SIZES) {
      expect(
        getRoleRadius(size, "control", 36) * SQUIRCLE_CORNER_SCALE
      ).toBeLessThanOrEqual(18)
    }
  })

  it("keep a card as round as its popups and the panel around it", () => {
    for (const size of RADIUS_SIZES) {
      for (const density of DENSITY_NAMES) {
        const height = controlHeight(density)
        expect(getRoleRadius(size, "card", height)).toBeGreaterThanOrEqual(
          getRoleRadius(size, "surface", height)
        )
      }
      expect(getRoleRadius(size, "card", 36)).toBe(
        getRoleRadius(size, "panel", 36)
      )
    }
  })

  it("rank the roles mark < control <= surface < panel", () => {
    for (const size of RADIUS_SIZES) {
      for (const density of DENSITY_NAMES) {
        const height = controlHeight(density)
        const radius = (role: (typeof RADIUS_ROLES)[number]) =>
          getRoleRadius(size, role, height)
        expect(radius("mark")).toBeLessThan(radius("control"))
        expect(radius("control")).toBeLessThanOrEqual(radius("surface"))
        expect(radius("surface")).toBeLessThan(radius("panel"))
      }
    }
  })
})

describe("layered corners", () => {
  it("subtract the inset for a nested corner, never below the mark", () => {
    expect(getNestedRadius({ outer: 12, inset: 4, mark: 4 })).toBe(8)
    expect(getNestedRadius({ outer: 12, inset: 16, mark: 4 })).toBe(4)
  })

  it("add the inset for a wrapping corner", () => {
    expect(getWrappingRadius({ inner: 8, inset: 8 })).toBe(16)
  })

  it("make popup rows concentric", () => {
    for (const size of RADIUS_SIZES) {
      for (const density of DENSITY_NAMES) {
        const height = controlHeight(density)
        const row = getNestedRadius({
          outer: getRoleRadius(size, "surface", height),
          inset: POPUP_INSET,
          mark: getRoleRadius(size, "mark", height),
        })
        expect(row).toBe(getRoleRadius(size, "surface", height) - 4)
      }
    }
  })
})

describe("radius CSS", () => {
  it("write each size's ratios and bases", () => {
    expect(toRadiusVars("medium")).toMatchObject({
      "radius-control-ratio": "0.25",
      "radius-surface-base": "14px",
    })
    expect(toRadiusVars("small")).toMatchObject({
      "radius-surface-base": "6px",
      "radius-mark-base": "2px",
    })
  })

  it("draw a squircle on everything but full rounds, at every size", () => {
    const [everything, fullRounds] = Object.values(RADIUS_BASE_CSS)
    expect(everything).toEqual({
      "corner-shape": "var(--corner-shape, superellipse(1.5))",
    })
    expect(fullRounds).toEqual({ "corner-shape": "round" })
    expect(JSON.stringify(RADIUS_SWITCH_CSS)).not.toContain("corner-shape")
  })

  it("compute the roles from the control height in every scope", () => {
    for (const role of RADIUS_ROLES) {
      expect(RADIUS_ROLE_VARS[`radius-${role}`]).toContain("--density-36")
      expect(RADIUS_ROLE_VARS[`radius-${role}`]).toContain(
        "--radius-corner-scale"
      )
    }
  })

  it("step a small card's corner down with its inset, never below a popup's", () => {
    expect(RADIUS_ROLE_VARS["radius-card-sm"]).toBe(
      "max(var(--radius-surface), calc(var(--radius-card) - var(--density-4)))"
    )
    expect(RADIUS_ROLE_VARS["radius-card-inner"]).toBe(
      "max(var(--radius-mark), calc(var(--radius-card) - var(--density-4)))"
    )
  })

  it("subtract an unscaled inset for nested rows and inner parts", () => {
    expect(RADIUS_ROLE_VARS["radius-nested"]).toBe(
      "max(var(--radius-mark), calc(var(--radius-surface) - 4px))"
    )
    expect(RADIUS_ROLE_VARS["radius-inner"]).toBe(
      "max(var(--radius-mark), calc(var(--radius-control) - var(--density-4)))"
    )
  })

  it("inset an input group's small button and keycap by half the height they leave", () => {
    expect(RADIUS_ROLE_VARS["radius-addon"]).toBe(
      "max(var(--radius-mark), calc(var(--radius-control) - (var(--density-36) - max(1.5rem, var(--density-24))) / 2))"
    )
    expect(RADIUS_ROLE_VARS["radius-addon-key"]).toBe(
      "max(var(--radius-mark), calc(var(--radius-control) - (var(--density-36) - var(--density-20)) / 2))"
    )
  })

  it("add the inset for tracks around controls", () => {
    expect(RADIUS_ROLE_VARS["radius-wrap"]).toBe(
      "calc(var(--radius-control) + var(--density-4))"
    )
  })
})

describe("native radii", () => {
  it("resolve every role and layer in px for a density", () => {
    expect(getNativeRadii("medium", DENSITIES.default)).toEqual({
      control: 9,
      surface: 14,
      panel: 20,
      mark: 5,
      card: 20,
      cardSmall: 16,
      cardInner: 16,
      nested: 10,
      inner: 5,
      wrap: 13,
      chatControl: 13,
      addon: 5,
      addonKey: 5,
    })
  })

  it("keep Chat Input's controls almost square in Small", () => {
    expect(getNativeRadii("small", DENSITIES.default)).toMatchObject({
      control: 3,
      wrap: 7,
      chatControl: 4.5,
    })
  })
})
