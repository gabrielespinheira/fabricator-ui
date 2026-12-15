import { describe, expect, it, vi } from "vitest"

import {
  createRadioNameScope,
  getInputToggleType,
  getTextInputTraits,
  getToggleChecked,
} from "@/registry/fabricator/shared/lib/input-type-model"

describe("getInputToggleType", () => {
  it("names the types Input draws as a control", () => {
    expect(getInputToggleType("checkbox")).toBe("checkbox")
    expect(getInputToggleType("radio")).toBe("radio")
    expect(getInputToggleType("switch")).toBe("switch")
  })

  it("leaves text types to the text field", () => {
    expect(getInputToggleType(undefined)).toBeNull()
    expect(getInputToggleType("text")).toBeNull()
    expect(getInputToggleType("email")).toBeNull()
    expect(getInputToggleType("number")).toBeNull()
  })
})

describe("getToggleChecked", () => {
  it("follows checked when it is controlled", () => {
    expect(getToggleChecked({ checked: true, own: false })).toBe(true)
    expect(getToggleChecked({ checked: false, own: true })).toBe(false)
  })

  it("keeps its own state otherwise", () => {
    expect(getToggleChecked({ own: true })).toBe(true)
    expect(getToggleChecked({ own: false })).toBe(false)
  })
})

describe("createRadioNameScope", () => {
  it("checks one radio per name, like radios in one form", () => {
    const scope = createRadioNameScope()
    scope.select("plan", "pro")
    expect(scope.get("plan")).toBe("pro")
    scope.select("plan", "team")
    expect(scope.get("plan")).toBe("team")
    expect(scope.get("billing")).toBeUndefined()
  })

  it("keeps names apart", () => {
    const scope = createRadioNameScope()
    scope.select("plan", "pro")
    scope.select("billing", "yearly")
    expect(scope.get("plan")).toBe("pro")
    expect(scope.get("billing")).toBe("yearly")
  })

  it("lets a defaultChecked radio claim an unchecked name only", () => {
    const scope = createRadioNameScope()
    scope.claim("plan", "pro")
    scope.claim("plan", "team")
    expect(scope.get("plan")).toBe("pro")
  })

  it("tells subscribers when a name changes, and only then", () => {
    const scope = createRadioNameScope()
    const listener = vi.fn()
    const unsubscribe = scope.subscribe(listener)
    scope.select("plan", "pro")
    scope.select("plan", "pro")
    expect(listener).toHaveBeenCalledTimes(1)
    unsubscribe()
    scope.select("plan", "team")
    expect(listener).toHaveBeenCalledTimes(1)
  })

  it("forgets a name once its last radio leaves", () => {
    const scope = createRadioNameScope()
    const leaveA = scope.join("plan")
    const leaveB = scope.join("plan")
    scope.select("plan", "pro")
    leaveA()
    expect(scope.get("plan")).toBe("pro")
    leaveB()
    expect(scope.get("plan")).toBeUndefined()
  })
})

describe("getTextInputTraits", () => {
  it("gives each text type its keyboard", () => {
    expect(getTextInputTraits("email")).toEqual({
      inputMode: "email",
      isSecret: false,
      autoCapitalize: "none",
    })
    expect(getTextInputTraits("tel").inputMode).toBe("tel")
    expect(getTextInputTraits("url").inputMode).toBe("url")
    expect(getTextInputTraits("number").inputMode).toBe("decimal")
    expect(getTextInputTraits("search").inputMode).toBe("search")
  })

  it("hides a password and leaves its case alone", () => {
    expect(getTextInputTraits("password")).toEqual({
      inputMode: "text",
      isSecret: true,
      autoCapitalize: "none",
    })
  })

  it("keeps plain text plain", () => {
    expect(getTextInputTraits(undefined)).toEqual({
      inputMode: "text",
      isSecret: false,
    })
    expect(getTextInputTraits("text")).toEqual({
      inputMode: "text",
      isSecret: false,
    })
  })
})
