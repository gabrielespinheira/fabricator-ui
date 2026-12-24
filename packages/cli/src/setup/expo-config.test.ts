import { describe, expect, it } from "vitest"

import {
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
  const interPaths = NATIVE_FONT_FILES.map((font) => font.path)

  it("embeds Inter's cuts under one family on iOS and Android", () => {
    const result = registerNativeFonts({
      name: "kept",
      expo: { name: "app", plugins: ["expo-router"] },
    })
    expect(result.status).toBe("added")
    if (result.status !== "added") return
    const expo = result.appJson.expo as { name: string; plugins: unknown[] }
    expect(result.appJson.name).toBe("kept")
    expect(expo.name).toBe("app")
    expect(expo.plugins[0]).toBe("expo-router")
    expect(expo.plugins[1]).toEqual([
      "expo-font",
      {
        ios: { fonts: interPaths },
        android: {
          fonts: [
            {
              fontFamily: "Inter",
              fontDefinitions: NATIVE_FONT_FILES.map(({ path, weight }) => ({
                path,
                weight,
              })),
            },
          ],
        },
      },
    ])
    // Every weight the native styles use, as a module path expo-font resolves.
    expect(NATIVE_FONT_FILES.map((font) => font.weight)).toEqual([
      400, 500, 600, 700,
    ])
  })

  it("merges into the app's own expo-font entry, which runs once", () => {
    const result = registerNativeFonts({
      expo: {
        plugins: [
          ["expo-font", { fonts: ["./assets/Brand.otf"] }],
          "expo-router",
        ],
      },
    })
    if (result.status !== "added") throw new Error(result.status)
    const plugins = (result.appJson.expo as { plugins: unknown[] }).plugins
    expect(plugins).toHaveLength(2)
    expect(plugins[1]).toBe("expo-router")
    const [name, props] = plugins[0] as [string, Record<string, unknown>]
    expect(name).toBe("expo-font")
    expect(props.fonts).toEqual(["./assets/Brand.otf"])
    expect((props.ios as { fonts: string[] }).fonts).toEqual(interPaths)
    expect(
      registerNativeFonts({ expo: { plugins: ["expo-font"] } }).status
    ).toBe("added")
  })

  it("leaves an app that already embeds Inter, or an app.json it can't read", () => {
    expect(
      registerNativeFonts({
        expo: {
          plugins: [
            [
              "expo-font",
              { fonts: ["node_modules/x/400Regular/Inter_400Regular.ttf"] },
            ],
          ],
        },
      }).status
    ).toBe("present")
    expect(registerNativeFonts({ name: "no expo key" }).status).toBe("unknown")
  })
})
