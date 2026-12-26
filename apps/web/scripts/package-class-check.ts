// The React package prefixes class lists it can see: `className`, `cn()`,
// `cva()` and constants that reach them. A class list anywhere else would ship
// without styles, so the build fails on one, unless it is listed in
// package-class-exceptions.json as a string that only looks like classes. A
// file listed with a reason in place of strings is left out whole.

import path from "node:path"
import { __unstable__loadDesignSystem } from "@tailwindcss/node"
import ts from "@typescript/typescript6"

import exceptions from "./package-class-exceptions.json" with { type: "json" }
import { getThemeCss, getUtilitiesCss } from "./package-styles"
import { PACKAGE_CLASS_PREFIX } from "./react-package-source"

const web = path.resolve(import.meta.dirname, "..")

function stringLiterals(filename: string, source: string) {
  const document = ts.createSourceFile(
    filename,
    source,
    ts.ScriptTarget.Latest,
    true
  )
  const literals: string[] = []
  function visit(node: ts.Node) {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) return
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node))
      literals.push(node.text)
    ts.forEachChild(node, visit)
  }
  visit(document)
  return literals
}

/** Unprefixed strings made only of Tailwind classes, by file. */
export async function findUnprefixedClasses(
  files: ReadonlyMap<string, string>
) {
  const system = await __unstable__loadDesignSystem(
    [
      '@import "tailwindcss/theme.css";',
      '@import "tailwindcss/utilities.css";',
      '@import "tw-animate-css";',
      '@import "shadcn/tailwind.css";',
      getThemeCss(),
      getUtilitiesCss(),
    ].join("\n"),
    { base: web }
  )
  const listed: Record<string, string[] | string> = exceptions
  const suspects = new Map<string, string[]>()
  for (const [filename, source] of files) {
    const exception = listed[filename] ?? []
    if (typeof exception === "string") continue
    const allowed = new Set(exception)
    const lists = stringLiterals(filename, source).filter((text) => {
      const tokens = text.split(/\s+/).filter(Boolean)
      return (
        !allowed.has(text) &&
        !tokens.some((token) => token.startsWith(`${PACKAGE_CLASS_PREFIX}:`)) &&
        (tokens.length > 1 || tokens[0]?.includes(":"))
      )
    })
    if (lists.length) suspects.set(filename, lists)
  }
  const tokens = [
    ...new Set(
      [...suspects.values()].flat().flatMap((text) => text.split(/\s+/))
    ),
  ].filter(Boolean)
  const css = system.candidatesToCss(tokens)
  const valid = new Set(tokens.filter((_, index) => css[index]))
  const found = new Map<string, string[]>()
  for (const [filename, lists] of suspects) {
    const classes = lists.filter((text) =>
      text
        .split(/\s+/)
        .filter(Boolean)
        .every((token) => valid.has(token))
    )
    if (classes.length) found.set(filename, [...new Set(classes)])
  }
  return found
}

export function formatUnprefixedClasses(found: ReadonlyMap<string, string[]>) {
  return [
    "These strings look like class lists outside className, cn() or cva(), so the package would ship them without styles.",
    "Pass them through cn() or a constant that reaches one, or list a string that isn't a class list in apps/web/scripts/package-class-exceptions.json.",
    ...[...found].map(
      ([filename, classes]) =>
        `  ${filename}: ${classes.map((text) => JSON.stringify(text)).join(", ")}`
    ),
  ].join("\n")
}
