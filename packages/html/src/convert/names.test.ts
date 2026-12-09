import { describe, expect, it } from "vitest"

import {
  findClosestName,
  getAttributeName,
  getPropName,
  getTagName,
} from "./names"

describe("getTagName", () => {
  it.each([
    ["Button", "fab-button"],
    ["DialogTrigger", "fab-dialog-trigger"],
    ["SidebarMenuButton", "fab-sidebar-menu-button"],
    ["InputOTPSlot", "fab-input-otp-slot"],
    ["Toggle2", "fab-toggle2"],
  ])("names %s %s", (name, tag) => {
    expect(getTagName(name)).toBe(tag)
  })
})

describe("attribute and prop names", () => {
  it.each([
    ["default-value", "defaultValue"],
    ["class", "className"],
    ["for", "htmlFor"],
    ["aria-label", "aria-label"],
    ["data-state", "data-state"],
    ["side-offset", "sideOffset"],
  ])("maps %s to %s and back", (attribute, prop) => {
    expect(getPropName(attribute)).toBe(prop)
    expect(getAttributeName(prop)).toBe(attribute)
  })
})

describe("findClosestName", () => {
  it("suggests a near tag", () => {
    expect(
      findClosestName("fab-buton", ["fab-button", "fab-badge", "fab-card"])
    ).toBe("fab-button")
  })

  it("suggests nothing for a distant name", () => {
    expect(findClosestName("fab-spaceship", ["fab-button"])).toBeUndefined()
  })
})
