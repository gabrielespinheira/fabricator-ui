// A package app's theme: `fabricator.theme.ts`, which FabricatorRoot reads and
// Next.js renders on <html>. Written from the theme flags, with no network.

import { existsSync, readFileSync, writeFileSync } from "node:fs"
import path from "node:path"
import {
  getPackageFont,
  PACKAGE_FONTS,
  THEME_PACKAGE,
} from "@fabricator-ui/setup"

import cliPackage from "../../package.json" with { type: "json" }

export const THEME_FILE = "fabricator.theme.ts"

/** The theme package at the CLI's version: they release together. */
export const THEME_PACKAGE_SPEC = `${THEME_PACKAGE}@${cliPackage.version}`

function toKey(name: string) {
  return /^[A-Za-z_$][\w$]*$/.test(name) ? name : JSON.stringify(name)
}

/** The file's text for a look, as the flags give it (`{ primary: "violet" }`). */
export function buildThemeFile(look: Record<string, string>) {
  const entries = Object.entries(look)
  const input = entries.length
    ? `{\n${entries.map(([name, value]) => `  ${toKey(name)}: ${JSON.stringify(value)},`).join("\n")}\n}`
    : ""
  return `import { defineTheme } from "${THEME_PACKAGE}"

// The app's look: shape, density, motion, loader, typeface and colours, as
// fabricator.sharphaw.com/create sets them. A colour is a name ("violet") or a
// hex ("#7c3aed"). Change a value and every component follows;
// useTheme().setTheme changes it at runtime.
export const theme = defineTheme(${input})
`
}

/** Where the file goes: beside the app's code, in src/ when there is one. */
export function getThemeFilePath(appDir: string) {
  const directory = existsSync(path.join(appDir, "src"))
    ? path.join(appDir, "src")
    : appDir
  return path.join(directory, THEME_FILE)
}

/**
 * Writes the theme file, or leaves an existing one and notes the look to copy
 * into it when they differ.
 */
export function writeThemeFile(
  appDir: string,
  look: Record<string, string>,
  notes: string[]
) {
  const file = getThemeFilePath(appDir)
  const content = buildThemeFile(look)
  if (!existsSync(file)) writeFileSync(file, content, { flag: "wx" })
  else if (
    Object.keys(look).length > 0 &&
    readFileSync(file, "utf8") !== content
  )
    notes.push(
      `${path.relative(appDir, file)} already exists, so it kept its theme. The look you asked for:\n${content}`
    )
  return file
}

/** `../fabricator.theme` from a file to the theme, for an import. */
export function themeImportFrom(fromFile: string, themeFile: string) {
  const relative = path
    .relative(path.dirname(fromFile), themeFile)
    .split(path.sep)
    .join("/")
    .replace(/\.ts$/, "")
  return relative.startsWith(".") ? relative : `./${relative}`
}

/** The packages a package app adds for its theme: the contract and its typefaces. */
export function getThemeDependencies(look: Record<string, string>) {
  const fonts = [getPackageFont(look.font)]
  if (look.fontHeading && look.fontHeading in PACKAGE_FONTS) {
    const heading = getPackageFont(look.fontHeading)
    if (!fonts.some((entry) => entry.package === heading.package)) {
      fonts.push(heading)
    }
  }
  return {
    specs: [THEME_PACKAGE_SPEC, ...fonts.map((entry) => entry.spec)],
    versions: {
      [THEME_PACKAGE]: cliPackage.version,
      ...Object.fromEntries(
        fonts.map((entry) => [entry.package, entry.version])
      ),
    },
    fontImports: fonts.map((entry) => entry.import),
  }
}
