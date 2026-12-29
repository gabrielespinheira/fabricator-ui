// The code font's files, for the packages that ship them. Built by
// build-code-font.py from the Geist Mono sources beside them.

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
