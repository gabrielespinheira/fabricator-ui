/** `import "x"`, `import … from "x"` and `export … from "x"`. */
const STATEMENT =
  /^\s*(?:import\s*(?:[\w$*{},\s]*?\bfrom\s*)?|export\s*(?:type\s*)?(?:\*(?:\s*as\s+[\w$]+)?|\{[^}]*\})\s*from\s*)["']([^"'\n]+)["']/gm

/**
 * The npm packages a source file imports (`@base-ui/react/button` →
 * `@base-ui/react`). A registry item lists only what copy-in's `init` doesn't
 * install, and an isolated install (Bun or pnpm workspaces) hides the component
 * package's own dependencies from the app. A quoted `"from"` is a value, not an
 * import: `choice("from", "From")`. So are the words of a message that end in
 * from, and the code a block holds as text, such as an editor's sample files.
 */
export function importedPackages(source: string) {
  const code = source.replace(/`(?:\\[\s\S]|[^`\\])*`/g, "``")
  const names = new Set<string>()
  const specifiers = [
    ...code.matchAll(STATEMENT),
    ...source.matchAll(/\bimport\s*\(\s*["']([^"'\n]+)["']/g),
  ]
  for (const [, specifier = ""] of specifiers) {
    if (/^(?:[.~#/]|@\/|node:)/.test(specifier)) continue
    const parts = specifier.split("/")
    names.add(
      specifier.startsWith("@") ? parts.slice(0, 2).join("/") : parts[0]!
    )
  }
  return names
}
