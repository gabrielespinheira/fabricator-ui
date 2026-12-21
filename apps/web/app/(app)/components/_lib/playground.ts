import type * as React from "react"

// The props a playground lets people change, and the code it shows for them.
// Pure data and string building, so the controls, the preview and the Code
// tab read one source.

type ControlBase = {
  /** The prop's name in code. */
  name: string
  label: string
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
  SelectControl | BooleanControl | NumberControl | TextControl

export type PlaygroundValue = string | number | boolean

export type PlaygroundValues = Record<string, PlaygroundValue>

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
  const isInline =
    !opening.includes("\n") &&
    indent.length + opening.length + 1 <= MAX_INLINE_LENGTH
  // A multi-line attribute (a data literal) is indented as a whole.
  const openTag = isInline
    ? opening
    : [
        `<${tag}`,
        ...attributes.map((a) =>
          a
            .split("\n")
            .map((line) => `${indent}  ${line}`)
            .join("\n")
        ),
      ].join("\n")
  const closeBracket = isInline ? "" : `\n${indent}`

  if (children === undefined) {
    return isInline ? `${openTag} />` : `${openTag}${closeBracket}/>`
  }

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

/**
 * How a reader installs Fabricator UI: the package (`@fab-js/react`), or the
 * CLI copying each component's source into the app.
 */
export type Distribution = "package" | "source"

/** What `create` and `init` install: the `@fab-js` names (packages/setup). */
export const REACT_PACKAGE = "@fab-js/react"

/**
 * A package app installs the icons as `@fab-js/icons`, beside `@fab-js/react`;
 * copy-in code keeps the registry's `@fabricator-ui/icons`.
 */
export function toPackageIcons(code: string) {
  return code.replace(
    /(["'])@fabricator-ui\/icons(?=["'/])/g,
    "$1@fab-js/icons"
  )
}

/**
 * A playground's module, by the reader's distribution. A bare name is a
 * component (`tabs`): its package subpath, or the file the CLI writes. A full
 * specifier (`@fabricator-ui/icons`, `react`) stays as written, the icons in
 * the package's scope.
 */
export function resolveModule(module: string, distribution: Distribution) {
  if (module === "react" || !/^[a-z0-9-]+$/.test(module))
    return distribution === "package"
      ? toPackageIcons(`"${module}"`).slice(1, -1)
      : module
  return distribution === "package"
    ? `${REACT_PACKAGE}/${module}`
    : `@/components/ui/${module}`
}

export type PlaygroundImports = Readonly<Record<string, readonly string[]>>

/** An import line per module, names in the order given. */
export function formatImports(
  imports: PlaygroundImports,
  distribution: Distribution = "package"
): string {
  return Object.entries(imports)
    .map(
      ([module, names]) =>
        `import { ${names.join(", ")} } from "${resolveModule(module, distribution)}"`
    )
    .join("\n")
}

/** A whole example file: its imports, then one exported function. */
export function formatExample({
  imports,
  name,
  body,
  hooks,
  isClient = false,
  distribution = "package",
}: {
  imports: PlaygroundImports
  name: string
  body: string
  /** Lines that run before the return, such as state. */
  hooks?: readonly string[]
  isClient?: boolean
  distribution?: Distribution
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
  return `${header}${formatImports(imports, distribution)}\n\nexport function ${name}() {\n${hookLines}${returned}\n}\n`
}

/** `text-motion` → `TextMotionExample`, the example's function name. */
export function getExampleFunctionName(slug: string) {
  const words = slug
    .split("-")
    .map((word) => word[0]?.toUpperCase() + word.slice(1))
  return `${words.join("")}Example`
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

type ControlValue<Control> = Control extends {
  type: "select"
  options: readonly (infer Option)[]
}
  ? Option
  : Control extends { type: "boolean" }
    ? boolean
    : Control extends { type: "number" }
      ? number
      : string

/** Each control's value, typed by its kind and options. */
export type ControlValues<Controls extends readonly PlaygroundControl[]> = {
  [Control in Controls[number] as Control["name"]]: ControlValue<Control>
}

/**
 * The props to write: each value, or undefined at its default so the
 * component falls back to its own and the code leaves it out.
 */
export type ControlProps<Controls extends readonly PlaygroundControl[]> = {
  [Control in Controls[number] as Control["name"]]:
    ControlValue<Control> | undefined
}

export function getControlProps(
  controls: readonly PlaygroundControl[],
  values: PlaygroundValues
): Record<string, PlaygroundValue | undefined> {
  return Object.fromEntries(
    controls.map((control) => {
      const value = values[control.name] ?? control.defaultValue
      const isDefault = value === control.defaultValue
      return [
        control.name,
        isDefault && !control.isAlwaysWritten ? undefined : value,
      ]
    })
  )
}

/**
 * A component's playground: its controls, and the example it renders from
 * them. The example element is also its code (`writeJsx`), so anything it
 * renders is what a reader copies. `stage` wraps the example in the preview
 * only, for a result line or a reset that isn't part of the example.
 */
export type Playground = {
  controls: readonly PlaygroundControl[]
  render: (values: PlaygroundValues) => React.ReactElement
  stage?: (
    example: React.ReactElement,
    values: PlaygroundValues
  ) => React.ReactNode
}

export function definePlayground<
  const Controls extends readonly PlaygroundControl[],
>(playground: {
  controls: Controls
  render: (
    props: ControlProps<Controls>,
    values: ControlValues<Controls>
  ) => React.ReactElement
  stage?: (
    example: React.ReactElement,
    values: ControlValues<Controls>
  ) => React.ReactNode
}): Playground {
  const { controls, render, stage } = playground
  // The values come from these controls' defaults and their own inputs, so
  // they have the controls' types.
  const typed = (values: PlaygroundValues) =>
    values as unknown as ControlValues<Controls>
  return {
    controls,
    render: (values) =>
      render(
        getControlProps(controls, values) as unknown as ControlProps<Controls>,
        typed(values)
      ),
    stage: stage && ((example, values) => stage(example, typed(values))),
  }
}

/** Icons first, as the import sorter writes them, then components by name. */
export function sortImports(
  imports: Readonly<Record<string, readonly string[]>>
): PlaygroundImports {
  const rank = (module: string) => (module.startsWith("@") ? 0 : 1)
  return Object.fromEntries(
    Object.entries(imports).sort(
      ([a], [b]) => rank(a) - rank(b) || a.localeCompare(b)
    )
  )
}
