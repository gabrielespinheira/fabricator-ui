import { NATIVE_RELEASES } from "@/examples/native/__index__"
import { describe, expect, it } from "vitest"

import {
  COMPONENTS_HREF,
  getComponentSections,
  getExplorerComponents,
  getExplorerDemoNames,
  getPathFromUrl,
} from "./component-model"

describe("the Components directory", () => {
  it("lists BotFace by its component name in AI", () => {
    // Its badge comes and goes with the changelog.
    expect(getExplorerComponents(["bot-face"])).toMatchObject([
      { slug: "bot-face", title: "BotFace", group: "AI" },
    ])
  })
  it("badges the components the changelog marks new or updated", () => {
    // A release of fixes marks none, so this follows the generated list.
    const badged = getExplorerComponents(getExplorerDemoNames()).flatMap(
      ({ slug, release }) => (release ? [[slug, release]] : [])
    )
    const listed = getExplorerDemoNames().flatMap((name) =>
      NATIVE_RELEASES[name] ? [[name, NATIVE_RELEASES[name]]] : []
    )
    expect(badged.sort()).toEqual(listed.sort())
  })
  it("groups every component in docs order and sorts each group as the docs do", () => {
    const components = getExplorerComponents([
      "tabs",
      "switch",
      "button",
      "editor",
      "app-nav",
      "app-shell",
      "sidebar",
    ])
    const sections = getComponentSections(components)

    expect(sections.map((section) => section.title)).toEqual([
      "Basics",
      "App Shell",
      "Forms",
      "Advanced",
    ])
    expect(sections[0]?.data.map((component) => component.slug)).toEqual([
      "button",
      "tabs",
    ])
    expect(sections[1]?.data.map((component) => component.slug)).toEqual([
      "app-shell",
      "sidebar",
      "app-nav",
    ])
    expect(sections[2]?.data.map((item) => item.slug)).toEqual(["switch"])
    expect(sections.flatMap((section) => section.data)).toHaveLength(
      components.length
    )
    expect(components[0]?.slug).toBe("tabs")
  })

  it("omits empty groups", () => {
    expect(getComponentSections([])).toEqual([])
  })

  it("opens the directory from its deep link", () => {
    expect(getPathFromUrl("fabricator-ui://components")).toBe(COMPONENTS_HREF)
    expect(getPathFromUrl("fabricator-ui://components/button")).toBe(
      "/components/button"
    )
    expect(getPathFromUrl("fabricator-ui://blocks")).toBe("/blocks")
  })
})
