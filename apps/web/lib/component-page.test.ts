import { describe, expect, it } from "vitest"

import {
  getComponentPageName,
  getPagePlatforms,
  isReactNativeOnlyPage,
  REACT_NATIVE_ONLY_MARK,
  resolveDocsPlatform,
  toComponentMarkdown,
} from "./component-page"

describe("getComponentPageName", () => {
  it("reads the component from /docs/components/<name>", () => {
    expect(getComponentPageName(["components", "button"])).toBe("button")
  })

  it("is null for any other docs page", () => {
    expect(getComponentPageName(undefined)).toBeNull()
    expect(getComponentPageName(["installation", "next"])).toBeNull()
    expect(getComponentPageName(["components"])).toBeNull()
    expect(getComponentPageName(["app-shell", "main"])).toBeNull()
  })
})

describe("getPagePlatforms", () => {
  it("lists React first, then React Native", () => {
    expect(getPagePlatforms({ hasReact: true, hasReactNative: true })).toEqual([
      "react",
      "react-native",
    ])
  })

  it("leaves out a platform the component isn't on", () => {
    expect(getPagePlatforms({ hasReact: true, hasReactNative: false })).toEqual(
      ["react"]
    )
    expect(getPagePlatforms({ hasReact: false, hasReactNative: true })).toEqual(
      ["react-native"]
    )
  })
})

describe("isReactNativeOnlyPage", () => {
  it("knows the page the generator writes for a React Native component", () => {
    expect(
      isReactNativeOnlyPage(
        `---\ntitle: Text\n---\n\n${REACT_NATIVE_ONLY_MARK}\n`
      )
    ).toBe(true)
    expect(isReactNativeOnlyPage("---\ntitle: Button\n---\n\n## Usage\n")).toBe(
      false
    )
  })
})

describe("resolveDocsPlatform", () => {
  const both = ["react", "react-native"] as const

  it("opens on the first platform when the URL names none", () => {
    expect(resolveDocsPlatform(null, both)).toEqual({
      platform: "react",
      missing: null,
    })
  })

  it("opens the platform the URL names", () => {
    expect(resolveDocsPlatform("react-native", both)).toEqual({
      platform: "react-native",
      missing: null,
    })
  })

  it("opens the default and names the platform the component lacks", () => {
    expect(resolveDocsPlatform("react-native", ["react"])).toEqual({
      platform: "react",
      missing: "react-native",
    })
  })

  it("opens a one-platform page on its platform, whatever the URL says", () => {
    expect(resolveDocsPlatform(null, ["react-native"])).toEqual({
      platform: "react-native",
      missing: null,
    })
    expect(resolveDocsPlatform("react", ["react-native"])).toEqual({
      platform: "react-native",
      missing: "react",
    })
  })
})

describe("toComponentMarkdown", () => {
  const page = "---\ntitle: Button\n---\n\n## Usage\n\nPress it.\n"
  const reactNative =
    "---\ntitle: Button\n---\n\n## Usage\n\nTap it.\n\n### Sizes\n\nSmall.\n"

  it("puts the React Native half under its own heading, one level down", () => {
    expect(toComponentMarkdown({ page, reactNative })).toBe(
      "---\ntitle: Button\n---\n\n## Usage\n\nPress it.\n\n## React Native\n\n### Usage\n\nTap it.\n\n#### Sizes\n\nSmall.\n"
    )
  })

  it("keeps a React-only page as it is", () => {
    expect(toComponentMarkdown({ page, reactNative: null })).toBe(page)
  })

  it("gives a React Native page its half under the page's frontmatter", () => {
    expect(
      toComponentMarkdown({
        page: `---\ntitle: Text\ndescription: Text.\n---\n\n${REACT_NATIVE_ONLY_MARK}\n`,
        reactNative: "---\ntitle: Text\n---\n\n## Usage\n\nRead it.\n",
      })
    ).toBe(
      "---\ntitle: Text\ndescription: Text.\n---\n\n## Usage\n\nRead it.\n"
    )
  })

  it("leaves code blocks alone", () => {
    expect(
      toComponentMarkdown({
        page,
        reactNative:
          "---\ntitle: Button\n---\n\n```bash\n# not a heading\n```\n",
      })
    ).toBe(`${page}\n## React Native\n\n\`\`\`bash\n# not a heading\n\`\`\`\n`)
  })
})
