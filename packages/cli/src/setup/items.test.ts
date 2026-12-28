import { DEFAULT_PROJECT_SETUP, type ProjectSetup } from "@fabricator-ui/setup"
import { describe, expect, it } from "vitest"

import {
  buildNativeSetupInitUrl,
  buildSetupInitUrl,
  buildShellUrl,
  getNativeItems,
  getWebItems,
} from "./items"

const SITE = "https://fabricator.sharphaw.com"
const setup = (changes: Partial<ProjectSetup> = {}): ProjectSetup => ({
  ...DEFAULT_PROJECT_SETUP,
  ...changes,
})

describe("buildSetupInitUrl", () => {
  it("names the template and the base", () => {
    const url = new URL(
      buildSetupInitUrl(setup({ project: "new", framework: "vite" }), SITE)
    )
    expect(url.pathname).toBe("/init")
    expect(url.searchParams.get("template")).toBe("vite")
    expect(url.searchParams.get("base")).toBe("base")
  })

  it("names a monorepo's template", () => {
    const url = new URL(buildSetupInitUrl(setup({ project: "monorepo" }), SITE))
    expect(url.searchParams.get("template")).toBe("next-monorepo")
  })

  it("carries the look, and icons other than the default", () => {
    const url = new URL(
      buildSetupInitUrl(
        setup({ look: { radius: "xlarge" }, iconLibrary: "lucide" }),
        SITE
      )
    )
    expect(url.searchParams.get("radius")).toBe("xlarge")
    expect(url.searchParams.get("iconLibrary")).toBe("lucide")
    expect(
      new URL(buildSetupInitUrl(setup(), SITE)).searchParams.has("iconLibrary")
    ).toBe(false)
  })

  it("has no template for an existing project", () => {
    expect(
      new URL(
        buildSetupInitUrl(setup({ project: "existing" }), SITE)
      ).searchParams.has("template")
    ).toBe(false)
  })
})

describe("buildNativeSetupInitUrl", () => {
  it("asks for native, with the look", () => {
    const url = new URL(
      buildNativeSetupInitUrl(setup({ look: { radius: "xlarge" } }), SITE)
    )
    expect(url.searchParams.get("platform")).toBe("native")
    expect(url.searchParams.get("radius")).toBe("xlarge")
  })
})

describe("buildShellUrl", () => {
  it("names the framework and the desktop runtime", () => {
    const url = new URL(
      buildShellUrl(
        setup({
          project: "monorepo",
          desktop: "tauri",
          shell: { switcher: "command" },
        }),
        SITE,
        "next"
      )
    )
    expect(url.pathname).toBe("/init/app-shell")
    expect(url.searchParams.get("switcher")).toBe("command")
    expect(url.searchParams.get("framework")).toBe("next")
    expect(url.searchParams.get("desktop")).toBe("tauri")
  })

  it("asks for the native file", () => {
    const url = new URL(
      buildShellUrl(setup({ shell: { switcher: "command" } }), SITE, "expo")
    )
    expect(url.searchParams.get("platform")).toBe("native")
    expect(url.searchParams.get("switcher")).toBe("command")
    expect(url.searchParams.has("framework")).toBe(false)
  })

  it("carries icons other than the default", () => {
    expect(
      new URL(
        buildShellUrl(setup({ iconLibrary: "tabler" }), SITE, "vite")
      ).searchParams.get("iconLibrary")
    ).toBe("tabler")
  })
})

describe("the items a setup installs", () => {
  it("lists the web items, button first so it replaces the template's", () => {
    const [button, spinner, sounds, shell, url] = getWebItems(
      setup(),
      SITE,
      "next",
      []
    )
    expect([button, spinner, sounds, shell]).toEqual([
      "@fabricator/button",
      "@fabricator/spinner",
      "@fabricator/sounds",
      "@fabricator/app-shell",
    ])
    expect(url).toContain("/init/app-shell")
  })

  it("leaves out what's off, and adds every component", () => {
    expect(
      getWebItems(setup({ appShell: false, sound: false }), SITE, "next", [
        "card",
      ])
    ).toEqual(["@fabricator/button", "@fabricator/spinner", "@fabricator/card"])
  })

  it("does not reinstall the default spinner when adding the shell to an existing app", () => {
    expect(
      getWebItems(setup({ project: "existing" }), SITE, "vite", [])
    ).not.toContain("@fabricator/spinner")
    expect(
      getWebItems(
        setup({ project: "existing", look: { spinner: "cascade" } }),
        SITE,
        "vite",
        []
      )
    ).toContain("@fabricator/spinner")
  })

  it("lists the native items", () => {
    const items = getNativeItems(setup(), SITE, [])
    expect(items).toContain("@fabricator/fabricator-root")
    expect(items).toContain("@fabricator/sounds")
    expect(items.at(-1)).toContain("platform=native")
    expect(
      getNativeItems(setup({ appShell: false, sound: false }), SITE, [])
    ).toEqual([
      "@fabricator/fabricator-root",
      "@fabricator/button",
      "@fabricator/spinner",
    ])
  })
})

it("carries the spinner into web and native init", () => {
  const selected = setup({ look: { spinner: "cascade" } })
  expect(
    new URL(buildSetupInitUrl(selected, SITE)).searchParams.get("spinner")
  ).toBe("cascade")
  expect(
    new URL(buildNativeSetupInitUrl(selected, SITE)).searchParams.get("spinner")
  ).toBe("cascade")
})

it("installs the spinner even without an App Shell", () => {
  const selected = setup({ appShell: false, sound: false })
  expect(getWebItems(selected, SITE, "next", [])).toContain(
    "@fabricator/spinner"
  )
  expect(getNativeItems(selected, SITE, [])).toContain("@fabricator/spinner")
})

it("asks for themed icons where the theme can change them", () => {
  const icons = (patch: Parameters<typeof setup>[0]) =>
    new URL(buildShellUrl(setup(patch), SITE, "next")).searchParams.get("icons")
  expect(icons({ distribution: "package" })).toBe("fabricator-themed")
  expect(icons({ distribution: "source" })).toBeNull()
  expect(icons({ distribution: "source", look: { iconStyle: "fill" } })).toBe(
    "fabricator-themed"
  )
  expect(icons({ distribution: "source", iconLibrary: "tabler" })).toBeNull()
})
