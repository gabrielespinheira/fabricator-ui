import { describe, expect, it } from "vitest"

import {
  COMPONENTS_HREF,
  getComponentDocsUrl,
  getComponentInstallCommand,
  getComponentTitle,
  getDeferral,
  getDemoName,
  getExplorerComponents,
  getExplorerDemoNames,
} from "./component-model"

describe("the React Native example's component paths", () => {
  it("finds the demo a path opens", () => {
    expect(getDemoName(`${COMPONENTS_HREF}/avatar`)).toBe("avatar")
  })

  it("has no demo on the list or anywhere else", () => {
    expect(getDemoName(COMPONENTS_HREF)).toBeNull()
    expect(getDemoName("/")).toBeNull()
    expect(getDemoName("/components-extra/avatar")).toBeNull()
  })
})

describe("the React Native example's component titles", () => {
  it("titles a component from its name", () => {
    expect(getComponentTitle("dropdown-menu")).toBe("Dropdown Menu")
    expect(getComponentTitle("input-otp")).toBe("Input OTP")
  })

  it("takes the title its docs page writes", () => {
    expect(getComponentTitle("editor")).toBe("Rich Text Editor")
    expect(getComponentTitle("slide-to-confirm")).toBe("Slide to Confirm")
    expect(getComponentTitle("bot-face")).toBe("BotFace")
  })
})

describe("the React Native example's explorer", () => {
  it("lists every example and every component not on React Native yet", () => {
    const names = getExplorerDemoNames()
    expect(names).toContain("button")
    expect(names).toContain("stepper")
    expect(names).not.toContain("text")
    expect(names).not.toContain("sonner")
    expect(new Set(names).size).toBe(names.length)
  })

  it("has no deferral for a component on React Native", () => {
    expect(getDeferral("stepper")).toBeNull()
    expect(getDeferral("button")).toBeNull()
  })

  it("lists each demo under its title and the website's group", () => {
    expect(getExplorerComponents(["editor", "button"])).toMatchObject([
      { slug: "editor", title: "Rich Text Editor", group: "Advanced" },
      { slug: "button", title: "Button", group: "Basics" },
    ])
  })
})

describe("the React Native example's details panel", () => {
  it("installs a component with the CLI", () => {
    expect(getComponentInstallCommand("button")).toBe(
      "npx fabricator-ui@latest add button"
    )
  })

  it("links to the component's React Native docs", () => {
    expect(getComponentDocsUrl("dropdown-menu")).toBe(
      "https://fabricator.sharphaw.com/docs/components/dropdown-menu?platform=react-native"
    )
  })

  it("links a component on React Native to its native docs", () => {
    expect(getComponentDocsUrl("stepper")).toBe(
      "https://fabricator.sharphaw.com/docs/components/stepper?platform=react-native"
    )
  })
})
