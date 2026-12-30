// The code font's files and the handwriting's, for the packages that ship them.
// Built by build-code-font.py from the Geist Mono sources beside them, and by
// build-hand-font.py from Shantell Sans.

import { cp, mkdir, readdir } from "node:fs/promises"
import path from "node:path"

export const CODE_FONT_DIRECTORY = path.resolve(
  import.meta.dirname,
  "../registry/fabricator/assets/fonts/code"
)
const LICENCE = path.join(CODE_FONT_DIRECTORY, "../GeistMono-OFL.txt")

/**
 * Copies the font into a package's `directory` with its licence: the variable
 * files browsers load, or those and the static cuts React Native embeds.
 */
export async function copyCodeFonts(directory: string, files: "web" | "all") {
  await mkdir(directory, { recursive: true })
  for (const name of await readdir(CODE_FONT_DIRECTORY)) {
    if (files === "web" && !name.endsWith(".woff2")) continue
    await cp(path.join(CODE_FONT_DIRECTORY, name), path.join(directory, name))
  }
  await cp(LICENCE, path.join(directory, "OFL.txt"))
}

export const HAND_FONT_DIRECTORY = path.join(CODE_FONT_DIRECTORY, "../hand")

/** The same for the handwriting a hand-drawn Canvas is written in. */
export async function copyHandFonts(directory: string, files: "web" | "all") {
  await mkdir(directory, { recursive: true })
  for (const name of await readdir(HAND_FONT_DIRECTORY)) {
    if (files === "web" && !name.endsWith(".woff2")) continue
    await cp(path.join(HAND_FONT_DIRECTORY, name), path.join(directory, name))
  }
  await cp(
    path.join(HAND_FONT_DIRECTORY, "../ShantellSans-OFL.txt"),
    path.join(directory, "ShantellSans-OFL.txt")
  )
}
