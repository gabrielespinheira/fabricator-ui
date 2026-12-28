import postcss, { type Container } from "postcss"

import type { RegistryItem } from "./schema"

type Css = { [name: string]: string | Css }
function render(css: Css): string {
  return Object.entries(css)
    .map(([name, value]) => {
      if (typeof value === "string") return `${name}: ${value};`
      if (!Object.keys(value).length) return `${name};`
      return `${name} {\n${render(value)}\n}`
    })
    .join("\n")
}

// Merge at the rule that owns a declaration. An ordinary add fills missing
// tokens only. Applying a preset can change tokens without clearing app CSS.
function merge(target: Container, source: Container, overwrite: boolean) {
  for (const child of [...(source.nodes ?? [])]) {
    if (child.type === "comment") continue
    if (child.type === "decl") {
      const old = target.nodes?.find(
        (node) => node.type === "decl" && node.prop === child.prop
      )
      if (!old) target.append(child.clone())
      else if (overwrite && old.type === "decl") old.value = child.value
      continue
    }
    if (child.type !== "atrule" && child.type !== "rule") continue
    const old = target.nodes?.find((node) =>
      child.type === "atrule"
        ? node.type === "atrule" &&
          node.name === child.name &&
          node.params.replaceAll("'", '"') === child.params.replaceAll("'", '"')
        : node.type === "rule" && node.selector === child.selector
    )
    if (old) {
      if (child.nodes && (old.type === "atrule" || old.type === "rule"))
        merge(old, child, overwrite)
    } else if (child.type === "atrule" && child.name === "import") {
      const last = [...(target.nodes ?? [])]
        .reverse()
        .find(
          (node) =>
            node.type === "atrule" && ["charset", "import"].includes(node.name)
        )
      if (last) {
        const imported = child.clone()
        imported.raws.before = "\n"
        target.insertAfter(last, imported)
      } else target.prepend(child.clone())
    } else target.append(child.clone())
  }
}

function tokens(values: Record<string, string> = {}) {
  return Object.fromEntries(
    Object.entries(values).map(([key, value]) => [
      key.startsWith("--") ? key : `--${key}`,
      value,
    ])
  )
}
export function installSourceCss(
  input: string,
  items: Pick<RegistryItem, "css" | "cssVars">[],
  overwrite = false
) {
  const root = postcss.parse(input)
  const rules: Css = {}
  const theme: Record<string, string> = {}
  const light: Record<string, string> = {}
  const dark: Record<string, string> = {}
  for (const { css, cssVars } of items) {
    Object.assign(theme, tokens(cssVars?.theme))
    Object.assign(light, tokens(cssVars?.light))
    Object.assign(dark, tokens(cssVars?.dark))
    if (css) merge(root, postcss.parse(render(css)), overwrite)
  }
  // The palettes use the registry's conventional names. Tailwind 4 creates
  // utilities only for entries in a theme namespace.
  for (const token of Object.keys(light)) {
    const name = token.slice(2)
    if (
      /^(?:background|foreground|card|popover|primary|secondary|muted|accent|destructive|border|input|ring|chart|sidebar|info|success|warning)(?:-|$)/.test(
        name
      )
    )
      theme["--color-" + name] ??= `var(${token})`
  }
  if (light["--radius"])
    for (const [size, scale] of Object.entries({
      sm: 0.6,
      md: 0.8,
      lg: 1,
      xl: 1.4,
      "2xl": 1.8,
      "3xl": 2.2,
      "4xl": 2.6,
    }))
      theme["--radius-" + size] ??= `calc(var(--radius) * ${scale})`
  if (Object.keys(theme).length && !input.includes("@custom-variant dark"))
    merge(
      root,
      postcss.parse("@custom-variant dark (&:where(.dark, .dark *));"),
      false
    )
  if (Object.keys(theme).length) rules["@theme inline"] = theme
  if (Object.keys(light).length) rules[":root"] = light
  if (Object.keys(dark).length) rules[".dark"] = dark
  merge(root, postcss.parse(render(rules)), overwrite)
  return root.toString()
}
