import path from "node:path"

export type SizeBaseline = {
  initialJavascriptGzip: number
  cssGzip: number
  /** How far a size may grow past its baseline, as a fraction. */
  tolerance: number
}

export type MeasuredSizes = Omit<SizeBaseline, "tolerance">

// Bun's minified output: `import{a as b}from"./x.js"` or a bare `import"./x.js"`.
const STATIC_IMPORT = /\bimport\s*(?:[^"'()]*?\bfrom\s*)?["']([^"']+\.js)["']/g

/** Paths, relative to the package root, of the files `file` imports statically. */
export function findStaticImports(text: string, file: string) {
  const directory = path.posix.dirname(file)
  return Array.from(text.matchAll(STATIC_IMPORT), (match) =>
    path.posix.join(directory, match[1] ?? "")
  )
}

export function isOverBudget(measured: MeasuredSizes, baseline: SizeBaseline) {
  const keys = ["initialJavascriptGzip", "cssGzip"] as const
  return keys
    .filter((key) => measured[key] > baseline[key] * (1 + baseline.tolerance))
    .map(
      (key) =>
        `${key} is ${measured[key]} B, over the ${baseline[key]} B baseline by more than ${baseline.tolerance * 100}%. Shrink it, or raise packages/html/size-baseline.json in the same change and say why.`
    )
}

/** Snippet name to the axe rule ids it already breaks, in the website too. */
export type AxeBaseline = Record<string, readonly string[]>

/** Compares the snippets that ran against the baseline; snippets that didn't run aren't judged. */
export function findNewViolations(found: AxeBaseline, baseline: AxeBaseline) {
  const added: string[] = []
  const fixed: string[] = []
  for (const [snippet, rules] of Object.entries(found)) {
    const known = new Set(baseline[snippet] ?? [])
    for (const rule of rules)
      if (!known.has(rule)) added.push(`${snippet}: ${rule}`)
    for (const rule of known)
      if (!rules.includes(rule)) fixed.push(`${snippet}: ${rule}`)
  }
  return { added: added.sort(), fixed: fixed.sort() }
}
