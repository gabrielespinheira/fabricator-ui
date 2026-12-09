// shadcn's preset swaps the template's font call for the look's font but keeps
// the old name in the import, which lint then reports as unused.

const FONT_IMPORT = /^import \{([^}]*)\} from "next\/font\/google"\n/m

function isUsed(source: string, name: string) {
  return new RegExp(`\\b${name}\\(`).test(source)
}

export function removeUnusedFontImports(source: string) {
  const match = FONT_IMPORT.exec(source)
  if (!match?.[1]) return source
  const names = match[1]
    .split(",")
    .map((name) => name.trim())
    .filter(Boolean)
  const used = names.filter((name) => isUsed(source, name))
  if (used.length === names.length) return source
  const replacement =
    used.length > 0
      ? `import { ${used.join(", ")} } from "next/font/google"\n`
      : ""
  return source.replace(FONT_IMPORT, replacement)
}
