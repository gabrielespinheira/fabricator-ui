// The props a playground lets people change, and the code it shows for them.
// Pure data and string building, so the controls, the preview and the Code
// tab read one source.

type ControlBase = {
  /** The prop's name in code. */
  name: string
  label: string
  description: string
  /**
   * Written in code even at its default: the example should show it, or the
   * component's own default differs from the playground's.
   */
  isAlwaysWritten?: boolean
}

export type SelectControl = ControlBase & {
  type: "select"
  options: readonly string[]
  defaultValue: string
}

export type BooleanControl = ControlBase & {
  type: "boolean"
  defaultValue: boolean
}

export type NumberControl = ControlBase & {
  type: "number"
  min: number
  max: number
  step: number
  defaultValue: number
  /** Shown after the value in the control, never in code. */
  unit?: string
}

export type TextControl = ControlBase & {
  type: "text"
  defaultValue: string
}

export type PlaygroundControl =
  | SelectControl
  | BooleanControl
  | NumberControl
  | TextControl

export type PlaygroundValue = string | number | boolean

export type PlaygroundValues = Record<string, PlaygroundValue>

export type PropRow = {
  name: string
  type: string
  defaultValue: string
  description: string
}

export function getDefaultValues(
  controls: readonly PlaygroundControl[]
): PlaygroundValues {
  return Object.fromEntries(
    controls.map((control) => [control.name, control.defaultValue])
  )
}

function formatAttribute(control: PlaygroundControl, value: PlaygroundValue) {
  if (typeof value === "boolean") {
    return value ? control.name : `${control.name}={false}`
  }
  if (typeof value === "number") return `${control.name}={${value}}`
  return `${control.name}="${value}"`
}

/**
 * The JSX attributes for the values that differ from their defaults, and for
 * the controls always written, in the controls' order. `true` is written
 * bare, as people write it.
 */
export function formatAttributes(
  controls: readonly PlaygroundControl[],
  values: PlaygroundValues
): string[] {
  return controls.flatMap((control) => {
    const value = values[control.name] ?? control.defaultValue
    if (value === control.defaultValue && !control.isAlwaysWritten) return []
    return [formatAttribute(control, value)]
  })
}

const MAX_INLINE_LENGTH = 72

/**
 * One element as JSX: on one line while it fits, otherwise an attribute per
 * line. Children are indented under the tag; none closes it on itself.
 */
export function formatElement(
  tag: string,
  attributes: readonly string[],
  children?: string,
  indent = ""
): string {
  const inlineAttributes = attributes.map((attribute) => ` ${attribute}`)
  const opening = `<${tag}${inlineAttributes.join("")}`
  const isInline = indent.length + opening.length + 1 <= MAX_INLINE_LENGTH
  const openTag = isInline
    ? opening
    : [`<${tag}`, ...attributes.map((a) => `${indent}  ${a}`)].join("\n")
  const closeBracket = isInline ? "" : `\n${indent}`

  if (children === undefined) return `${openTag}${closeBracket} />`

  const isChildInline =
    isInline &&
    !children.includes("\n") &&
    indent.length + opening.length + children.length + tag.length + 4 <=
      MAX_INLINE_LENGTH
  if (isChildInline) return `${openTag}>${children}</${tag}>`

  const body = children
    .split("\n")
    .map((line) => (line ? `${indent}  ${line}` : line))
    .join("\n")
  return `${openTag}${closeBracket}>\n${body}\n${indent}</${tag}>`
}

/** An import line per module, names in the order given. */
export function formatImports(
  imports: Readonly<Record<string, readonly string[]>>
): string {
  return Object.entries(imports)
    .map(([module, names]) => `import { ${names.join(", ")} } from "${module}"`)
    .join("\n")
}

/** A whole example file: its imports, then one exported function. */
export function formatExample({
  imports,
  name,
  body,
  hooks,
  isClient = false,
}: {
  imports: Readonly<Record<string, readonly string[]>>
  name: string
  body: string
  /** Lines that run before the return, such as state. */
  hooks?: readonly string[]
  isClient?: boolean
}): string {
  const header = isClient ? `"use client"\n\n` : ""
  const hookLines = hooks?.length
    ? `${hooks.map((line) => `  ${line}`).join("\n")}\n\n`
    : ""
  const indented = body
    .split("\n")
    .map((line) => (line ? `    ${line}` : line))
    .join("\n")
  const returned = body.includes("\n")
    ? `  return (\n${indented}\n  )`
    : `  return ${body}`
  return `${header}${formatImports(imports)}\n\nexport function ${name}() {\n${hookLines}${returned}\n}\n`
}

function getTypeLabel(control: PlaygroundControl) {
  switch (control.type) {
    case "select":
      return control.options.map((option) => `"${option}"`).join(" | ")
    case "boolean":
      return "boolean"
    case "number":
      return "number"
    case "text":
      return "string"
  }
}

function getDefaultLabel(control: PlaygroundControl) {
  if (control.type === "select" || control.type === "text") {
    return `"${control.defaultValue}"`
  }
  return String(control.defaultValue)
}

/** The props table under the playground, one row per control. */
export function getPropRows(controls: readonly PlaygroundControl[]): PropRow[] {
  return controls.map((control) => ({
    name: control.name,
    type: getTypeLabel(control),
    defaultValue: getDefaultLabel(control),
    description: control.description,
  }))
}

function getStepDecimals(control: NumberControl) {
  return String(control.step).split(".")[1]?.length ?? 0
}

/** A number as the control shows it: its step's decimals and its unit. */
export function formatNumberValue(control: NumberControl, value: number) {
  return `${value.toFixed(getStepDecimals(control))}${control.unit ?? ""}`
}

/** A slider's value on its step, without float noise (12.4, not 12.39999). */
export function roundToStep(control: NumberControl, value: number) {
  const stepped = Math.round(value / control.step) * control.step
  return Number(stepped.toFixed(getStepDecimals(control)))
}
