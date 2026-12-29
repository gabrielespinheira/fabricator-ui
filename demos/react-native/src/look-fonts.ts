import { Geist_400Regular } from "@expo-google-fonts/geist/400Regular"
import { Geist_500Medium } from "@expo-google-fonts/geist/500Medium"
import { Geist_600SemiBold } from "@expo-google-fonts/geist/600SemiBold"
import { NotoSans_400Regular } from "@expo-google-fonts/noto-sans/400Regular"
import { NotoSans_500Medium } from "@expo-google-fonts/noto-sans/500Medium"
import { NotoSans_600SemiBold } from "@expo-google-fonts/noto-sans/600SemiBold"
import { type FontFamilyDefinition } from "expo-font"
import { Platform } from "react-native"

import { type Typeface, TYPEFACE_OPTIONS } from "@/registry/fabricator/typeface"

import CodeBold from "../../../apps/web/registry/fabricator/assets/fonts/code/GeistMonoCode-Bold.ttf"
import CodeMedium from "../../../apps/web/registry/fabricator/assets/fonts/code/GeistMonoCode-Medium.ttf"
import CodeMediumItalic from "../../../apps/web/registry/fabricator/assets/fonts/code/GeistMonoCode-MediumItalic.ttf"

const CODE_FONT = "Geist Mono Code"

// Inter is embedded in the binary. The demo supplies the two other families
// and the code font at runtime, with the same cuts available to Text in every
// component, so a build from before a font was added still draws it. An app
// the CLI sets up embeds the code font instead (registerNativeFonts).
export const DEMO_FONTS: FontFamilyDefinition[] = [
  {
    fontFamily: "Geist",
    fontDefinitions: [
      { path: Geist_400Regular, weight: 400 },
      { path: Geist_500Medium, weight: 500 },
      { path: Geist_600SemiBold, weight: 600 },
    ],
  },
  {
    fontFamily: "Noto Sans",
    fontDefinitions: [
      { path: NotoSans_400Regular, weight: 400 },
      { path: NotoSans_500Medium, weight: 500 },
      { path: NotoSans_600SemiBold, weight: 600 },
    ],
  },
  {
    fontFamily: CODE_FONT,
    fontDefinitions: [
      { path: CodeMedium, weight: 500 },
      { path: CodeMediumItalic, weight: 500, style: "italic" },
      { path: CodeBold, weight: 700 },
    ],
  },
]

/** Code's family once the fonts have loaded, and the packages' default before. */
export function getCodeFamily(isLoaded: boolean) {
  if (isLoaded) return CODE_FONT
  return Platform.OS === "ios" ? "Menlo" : "monospace"
}

export const FONT_FAMILIES: Record<Typeface, string> = {
  inter: "Inter",
  geist: "Geist",
  "noto-sans": "Noto Sans",
  "sf-pro": Platform.OS === "ios" ? "System" : "Inter",
}

export const FONT_OPTIONS = TYPEFACE_OPTIONS.filter(
  ({ value }) => value !== "sf-pro" || Platform.OS === "ios"
)
export const BUILT_IN_FONTS = FONT_OPTIONS.filter(
  ({ value }) => value === "inter" || value === "sf-pro"
)
