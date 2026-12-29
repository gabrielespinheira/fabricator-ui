/**
 * The npm packages a source file imports (`@base-ui/react/button` →
 * `@base-ui/react`). A registry item lists only what copy-in's `init` doesn't
 * install, and an isolated install (Bun or pnpm workspaces) hides the component
 * package's own dependencies from the app. A quoted `"from"` is a value, not an
 * import: `choice("from", "From")`.
 */
export function importedPackages(source: string) {
  const names = new Set<string>()
  const specifiers = source.matchAll(
    /(?:(?<!["'`])\bfrom|^\s*import|\bimport\s*\()\s*["']([^"']+)["']/gm
  )
  for (const [, specifier = ""] of specifiers) {
    if (/^(?:[.~#/]|@\/|node:)/.test(specifier)) continue
    const parts = specifier.split("/")
    names.add(
      specifier.startsWith("@") ? parts.slice(0, 2).join("/") : parts[0]!
    )
  }
  return names
}
