// Expo's template names the app after its folder ("mobile" in a monorepo) and
// leaves the store ids to a prompt on the first native build.

import { CODE_FONT_FAMILY } from "@fabricator-ui/setup"
import { z } from "zod"

const appJsonSchema = z.looseObject({
  expo: z.looseObject({
    ios: z.looseObject({}).optional(),
    android: z.looseObject({}).optional(),
  }),
})

/** Android allows no hyphen, and no segment that starts with a digit. */
export function toMobileIdentifier(name: string) {
  const slug = name.toLowerCase().replace(/[^a-z0-9]/g, "")
  return `app.${/^[a-z]/.test(slug) ? slug : `a${slug}`}.mobile`
}

export function nameExpoApp(appJson: unknown, appName: string) {
  const { expo, ...rest } = appJsonSchema.parse(appJson)
  const identifier = toMobileIdentifier(appName)
  return {
    ...rest,
    expo: {
      ...expo,
      name: appName,
      ios: { ...expo.ios, bundleIdentifier: identifier },
      android: { ...expo.android, package: identifier },
    },
  }
}

// --- Fonts -------------------------------------------------------------------
// The native styles draw in Inter (`--font-sans`) at 400, 500, 600 and 700,
// and React Native picks each cut from the family by `fontWeight`. Loading
// the files at runtime (`useFonts`) names each cut as its own family, so 500
// draws as 400; expo-font's config plugin embeds them in the binary under one
// family instead. expo-font resolves a path it can't find from the project
// root as a module, so the paths work wherever the package manager put them.
// Code draws in one more family, from the theme package. Its cuts are the ones
// code uses: medium, its italic for comments, and bold.

export const NATIVE_FONT_FAMILY = "Inter"
export const NATIVE_FONT_PACKAGE = "@expo-google-fonts/inter"
export const NATIVE_FONT_FILES = [
  {
    weight: 400,
    path: `${NATIVE_FONT_PACKAGE}/400Regular/Inter_400Regular.ttf`,
  },
  { weight: 500, path: `${NATIVE_FONT_PACKAGE}/500Medium/Inter_500Medium.ttf` },
  {
    weight: 600,
    path: `${NATIVE_FONT_PACKAGE}/600SemiBold/Inter_600SemiBold.ttf`,
  },
  { weight: 700, path: `${NATIVE_FONT_PACKAGE}/700Bold/Inter_700Bold.ttf` },
] as const

type NativeFontFile = { path: string; weight: number; style?: "italic" }

/** The code font's cuts, in the theme package the app installs. */
export function getNativeCodeFontFiles(themePackage: string): NativeFontFile[] {
  const directory = `${themePackage}/fonts`
  return [
    { weight: 500, path: `${directory}/GeistMonoCode-Medium.ttf` },
    {
      weight: 500,
      style: "italic",
      path: `${directory}/GeistMonoCode-MediumItalic.ttf`,
    },
    { weight: 700, path: `${directory}/GeistMonoCode-Bold.ttf` },
  ]
}

const fontPropsSchema = z.looseObject({
  ios: z.looseObject({ fonts: z.array(z.string()).optional() }).optional(),
  android: z.looseObject({ fonts: z.array(z.unknown()).optional() }).optional(),
})

const appPluginsSchema = z.looseObject({
  expo: z.looseObject({ plugins: z.array(z.unknown()).optional() }),
})

/**
 * The app.json with Inter and the code font registered through expo-font,
 * merged into an existing `expo-font` entry (the plugin runs once per app). An
 * app that already embeds one gets the other, "present" when it has both, and
 * "unknown" is an app.json this can't read.
 */
export function registerNativeFonts(
  appJson: unknown,
  themePackage: string
):
  | { status: "added"; appJson: Record<string, unknown> }
  | { status: "present" | "unknown" } {
  const parsed = appPluginsSchema.safeParse(appJson)
  if (!parsed.success) return { status: "unknown" }
  const { expo, ...rest } = parsed.data
  const plugins = expo.plugins ?? []
  const index = plugins.findIndex(
    (entry) =>
      entry === "expo-font" ||
      (Array.isArray(entry) && entry[0] === "expo-font")
  )
  const current = index === -1 ? undefined : plugins[index]
  const registered = JSON.stringify(current ?? "")
  const families = [
    {
      name: NATIVE_FONT_FAMILY,
      file: "Inter_400Regular",
      files: NATIVE_FONT_FILES as readonly NativeFontFile[],
    },
    {
      name: CODE_FONT_FAMILY,
      file: "GeistMonoCode-Medium",
      files: getNativeCodeFontFiles(themePackage),
    },
  ].filter((family) => !registered.includes(family.file))
  if (families.length === 0) return { status: "present" }
  const props = fontPropsSchema.safeParse(
    Array.isArray(current) ? (current[1] ?? {}) : {}
  )
  if (!props.success) return { status: "unknown" }
  const entry = [
    "expo-font",
    {
      ...props.data,
      ios: {
        ...props.data.ios,
        fonts: [
          ...(props.data.ios?.fonts ?? []),
          ...families.flatMap(({ files }) => files.map((font) => font.path)),
        ],
      },
      android: {
        ...props.data.android,
        fonts: [
          ...(props.data.android?.fonts ?? []),
          ...families.map(({ name, files }) => ({
            fontFamily: name,
            fontDefinitions: files.map(({ path, weight, style }) => ({
              path,
              weight,
              ...(style && { style }),
            })),
          })),
        ],
      },
    },
  ]
  const nextPlugins =
    index === -1
      ? [...plugins, entry]
      : plugins.map((plugin, position) => (position === index ? entry : plugin))
  return {
    status: "added",
    appJson: { ...rest, expo: { ...expo, plugins: nextPlugins } },
  }
}
