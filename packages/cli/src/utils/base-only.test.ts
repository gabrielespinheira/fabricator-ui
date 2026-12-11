import { describe, expect, it } from "vitest"

import { findBaseOnlyItems, getBaseOnlyMessage } from "./base-only"

describe("findBaseOnlyItems", () => {
  const uiSdk = new Set(["button", "sign-in-01"])
  const base = new Set(["button", "sign-in-01", "login-01", "sidebar-07"])

  it("names the items only the Base UI registry has", () => {
    expect(
      findBaseOnlyItems(["button", "login-01", "sidebar-07"], uiSdk, base)
    ).toEqual(["login-01", "sidebar-07"])
  })

  it("leaves names neither registry has to the install, which reports them", () => {
    expect(findBaseOnlyItems(["buton"], uiSdk, base)).toEqual([])
  })
})

describe("getBaseOnlyMessage", () => {
  it("says which items are Base UI only and what to do", () => {
    expect(getBaseOnlyMessage(["login-01"])).toBe(
      "login-01 is on Base UI only, so it can't install on UI SDK. Use a Fabricator block, or a project on Base UI."
    )
    expect(getBaseOnlyMessage(["login-01", "sidebar-07"])).toMatch(
      /^login-01 and sidebar-07 are on Base UI only, so they can't/
    )
  })
})
