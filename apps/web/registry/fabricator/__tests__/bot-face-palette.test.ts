import { readFileSync } from "node:fs"
import path from "node:path"
import { expect, it } from "vitest"

import { roleLiterals } from "@/registry/fabricator/color-roles"
import {
  LEGACY_ROLE_PRESETS,
  ROLE_PRESETS,
} from "@/registry/fabricator/look-presets"

// The web app's folder, so the test runs from any working directory.
const WEB = path.resolve(import.meta.dirname, "../../..")

const HUES = [
  "blue",
  "indigo",
  "violet",
  "pink",
  "red",
  "orange",
  "amber",
  "green",
  "teal",
]

const PRESETS = [
  ...ROLE_PRESETS.primary,
  { value: "indigo", color: LEGACY_ROLE_PRESETS.indigo },
]

it("draws named BotFace hues as the marks of the primary presets", () => {
  for (const platform of ["fabricator", "native"]) {
    const source = readFileSync(
      path.join(WEB, `registry/styles/${platform}/bot-face.css`),
      "utf8"
    )
    for (const hue of HUES) {
      const preset = PRESETS.find(({ value }) => value === hue)!
      const [light, dark] = (["light", "dark"] as const).map((mode) =>
        roleLiterals("primary", mode, preset.color)["primary-mark"].replaceAll(
          " ",
          "_"
        )
      )
      expect(source).toContain(
        `.cn-bot-face-color-${hue} {\n  @apply text-[${light}] dark:text-[${dark}];`
      )
    }
  }
})
