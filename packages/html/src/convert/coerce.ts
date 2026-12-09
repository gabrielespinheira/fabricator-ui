import type { PropSpec } from "../manifest"

export type Coerced =
  | { ok: true; value: unknown }
  | { ok: false; problem: string; value?: unknown }

/** An attribute's text as the prop's type. A bad value is reported and, where sensible, still passed on. */
export function coerceAttribute(
  text: string,
  spec: PropSpec | undefined
): Coerced {
  if (!spec) return { ok: true, value: text }
  switch (spec.kind) {
    case "boolean":
      if (text === "" || text === "true") return { ok: true, value: true }
      if (text === "false") return { ok: true, value: false }
      return {
        ok: false,
        problem: `expects true or false, got "${text}"`,
        value: true,
      }
    case "number": {
      const value = Number(text)
      if (text.trim() !== "" && Number.isFinite(value))
        return { ok: true, value }
      return { ok: false, problem: `expects a number, got "${text}"` }
    }
    case "enum": {
      const values = spec.values ?? []
      const isBooleanLike = values.includes("true") || values.includes("false")
      if (isBooleanLike && (text === "" || text === "true"))
        return { ok: true, value: true }
      if (isBooleanLike && text === "false") return { ok: true, value: false }
      if (values.includes(text)) return { ok: true, value: text }
      if (values.length === 0) return { ok: true, value: text }
      return {
        ok: false,
        problem: `expects one of ${values.map((value) => `"${value}"`).join(", ")}, got "${text}"`,
        value: text,
      }
    }
    case "json":
      return parseJson(text)
    case "function":
      return {
        ok: false,
        problem:
          "is a function, which HTML can't express. Use a wf-* action or a default value",
      }
    case "node":
    case "string":
      return { ok: true, value: text }
  }
}

export function parseJson(text: string): Coerced {
  try {
    return { ok: true, value: JSON.parse(text) as unknown }
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error)
    return { ok: false, problem: `expects JSON: ${reason}`, value: text }
  }
}

/** `style="gap: 4px; --x: 1"` → `{ gap: "4px", "--x": "1" }`, as React wants it. */
export function parseStyle(text: string) {
  const style: Record<string, string> = {}
  for (const declaration of text.split(";")) {
    const colon = declaration.indexOf(":")
    if (colon === -1) continue
    const property = declaration.slice(0, colon).trim()
    const value = declaration.slice(colon + 1).trim()
    if (!property || !value) continue
    const key = property.startsWith("--")
      ? property
      : property.replace(/-([a-z])/g, (_, letter: string) =>
          letter.toUpperCase()
        )
    style[key] = value
  }
  return style
}
