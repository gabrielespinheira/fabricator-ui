// Works out a CSS colour the way a browser does, so the tests can hold the
// recipes the stylesheet carries to the literals TypeScript computes.

type Vars = Record<string, string>

/** `var(--name)` replaced by its value, until none is left. */
export function resolveVars(value: string, vars: Vars): string {
  const next = value.replace(/var\(--([\w-]+)\)/g, (_, name: string) => {
    const found = vars[name]
    if (found === undefined) throw new Error(`--${name} has no value`)
    return found
  })
  return next === value ? value : resolveVars(next, vars)
}

const NAMES = "calc|min|max|clamp|cos|sin|deg"
const EXPRESSION = new RegExp(`^(?:${NAMES}|[\\d\\s.+\\-*/(),])*$`)

function evaluate(expression: string): number {
  if (!EXPRESSION.test(expression))
    throw new Error(`can't evaluate ${expression}`)
  const js = expression
    .replaceAll("calc(", "(")
    .replace(/([\d.]+)deg/g, "($1 * Math.PI / 180)")
    .replace(/\b(min|max|cos|sin)\(/g, "Math.$1(")
  const clamp = (low: number, value: number, high: number) =>
    Math.max(low, Math.min(value, high))
  return Number(new Function("clamp", `return ${js}`)(clamp))
}

/** Splits on the spaces outside brackets. */
function splitChannels(inner: string) {
  const parts: string[] = []
  let depth = 0
  let part = ""
  for (const char of inner) {
    if (char === "(") depth++
    if (char === ")") depth--
    if (char === " " && depth === 0) {
      if (part) parts.push(part)
      part = ""
    } else part += char
  }
  if (part) parts.push(part)
  return parts.filter((token) => token !== "/")
}

/** An `oklch()` colour's numbers, with its variables and maths worked out. */
export function evaluateOklch(color: string, vars: Vars = {}) {
  const inner = resolveVars(color, vars)
    .trim()
    .match(/^oklch\((.*)\)$/)?.[1]
  if (!inner) throw new Error(`${color} isn't an oklch() colour`)
  const [l, c, h, alpha = 1] = splitChannels(inner).map(evaluate)
  return { l, c, h, alpha }
}
