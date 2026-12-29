import { describe, expect, it } from "vitest"

import {
  getNativeCodeFontFiles,
  nameExpoApp,
  NATIVE_FONT_FILES,
  registerNativeFonts,
  toMobileIdentifier,
} from "./expo-config"

describe("toMobileIdentifier", () => {
  it("makes an id both iOS and Android accept", () => {
    expect(toMobileIdentifier("Acme")).toBe("app.acme.mobile")
    // Android allows no hyphen, and no segment that starts with a digit.
    expect(toMobileIdentifier("my-app_2")).toBe("app.myapp2.mobile")
    expect(toMobileIdentifier("123")).toBe("app.a123.mobile")
  })
})

describe("nameExpoApp", () => {
  it("names the app and fills in the ids a first native build would ask for", () => {
    expect(
      nameExpoApp({ expo: { name: "mobile", slug: "mobile" } }, "my-app").expo
    ).toEqual({
      name: "my-app",
      slug: "mobile",
      ios: { bundleIdentifier: "app.myapp.mobile" },
      android: { package: "app.myapp.mobile" },
    })
  })

  it("keeps what the template already set", () => {
    const named = nameExpoApp(
      {
        extra: true,
        expo: {
          ios: { supportsTablet: true },
          android: { adaptiveIcon: { backgroundColor: "#fff" } },
          plugins: ["expo-router"],
        },
      },
      "shop"
    )
    expect(named).toMatchObject({
      extra: true,
      expo: {
        ios: { supportsTablet: true },
        android: { adaptiveIcon: { backgroundColor: "#fff" } },
        plugins: ["expo-router"],
      },
    })
  })
})

describe("registerNativeFonts", () => {
  const THEME = "@fab-js/theme"
  const interPaths = NATIVE_FONT_FILES.map((font) => font.path)
  const code = getNativeCodeFontFiles(THEME)
  const codePaths = code.map((font) => font.path)
  const codeFamily = {
    fontFamily: "Geist Mono Code",
    fontDefinitions: [
      { path: codePaths[0], weight: 500 },
      { path: codePaths[1], weight: 500, style: "italic" },
      { path: codePaths[2], weight: 700 },
    ],
  }

  it("embeds each font's cuts under one family on iOS and Android", () => {
    const result = registerNativeFonts(
      {
        name: "kept",
        expo: { name: "app", plugins: ["expo-router"] },
      },
      THEME
    )
    expect(result.status).toBe("added")
    if (result.status !== "added") return
    const expo = result.appJson.expo as { name: string; plugins: unknown[] }
    expect(result.appJson.name).toBe("kept")
    expect(expo.name).toBe("app")
    expect(expo.plugins[0]).toBe("expo-router")
    expect(expo.plugins[1]).toEqual([
      "expo-font",
      {
        ios: { fonts: [...interPaths, ...codePaths] },
        android: {
          fonts: [
            {
              fontFamily: "Inter",
              fontDefinitions: NATIVE_FONT_FILES.map(({ path, weight }) => ({
                path,
                weight,
              })),
            },
            codeFamily,
          ],
        },
      },
    ])
    // Every weight the native styles use, as a module path expo-font resolves.
    expect(NATIVE_FONT_FILES.map((font) => font.weight)).toEqual([
      400, 500, 600, 700,
    ])
    expect(codePaths[0]).toBe("@fab-js/theme/fonts/GeistMonoCode-Medium.ttf")
  })

  it("merges into the app's own expo-font entry, which runs once", () => {
    const result = registerNativeFonts(
      {
        expo: {
          plugins: [
            ["expo-font", { fonts: ["./assets/Brand.otf"] }],
            "expo-router",
          ],
        },
      },
      THEME
    )
    if (result.status !== "added") throw new Error(result.status)
    const plugins = (result.appJson.expo as { plugins: unknown[] }).plugins
    expect(plugins).toHaveLength(2)
    expect(plugins[1]).toBe("expo-router")
    const [name, props] = plugins[0] as [string, Record<string, unknown>]
    expect(name).toBe("expo-font")
    expect(props.fonts).toEqual(["./assets/Brand.otf"])
    expect((props.ios as { fonts: string[] }).fonts).toEqual([
      ...interPaths,
      ...codePaths,
    ])
    expect(
      registerNativeFonts({ expo: { plugins: ["expo-font"] } }, THEME).status
    ).toBe("added")
  })

  it("adds the code font to an app that already embeds Inter, once", () => {
    const inter = {
      expo: {
        plugins: [
          [
            "expo-font",
            { fonts: ["node_modules/x/400Regular/Inter_400Regular.ttf"] },
          ],
        ],
      },
    }
    const result = registerNativeFonts(inter, THEME)
    if (result.status !== "added") throw new Error(result.status)
    const [[, props]] = (
      result.appJson.expo as { plugins: [string, Record<string, unknown>][] }
    ).plugins as [[string, Record<string, unknown>]]
    expect(props.ios).toEqual({ fonts: codePaths })
    expect(props.android).toEqual({ fonts: [codeFamily] })
    expect(registerNativeFonts(result.appJson, THEME).status).toBe("present")
  })

  it("leaves an app.json it can't read", () => {
    expect(registerNativeFonts({ name: "no expo key" }, THEME).status).toBe(
      "unknown"
    )
  })
})
