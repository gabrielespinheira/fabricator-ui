import * as React from "react"

import { formatElement } from "./playground"

// A playground's preview written back as JSX: the element tree it renders,
// with each component under the name and module it's exported from. The
// preview and its code are one value, so they can't disagree, and the
// imports are the components the tree uses.

export type ExportName = { name: string; module: string }

/** Component → the name and module a reader imports it by. */
export type ExportNames = ReadonlyMap<unknown, ExportName>

/**
 * Indexes modules by identity: `{ tabs: TabsModule }` maps each export of
 * the tabs module to `{ name, module: "tabs" }`. Export names survive
 * minification, unlike function names. The first module to export a value
 * names it.
 */
export function indexExports(
  modules: Readonly<Record<string, Readonly<Record<string, unknown>>>>
): ExportNames {
  const names = new Map<unknown, ExportName>()
  for (const [module, exports] of Object.entries(modules)) {
    for (const [name, value] of Object.entries(exports)) {
      const isComponent =
        typeof value === "function" ||
        (typeof value === "object" && value !== null && "$$typeof" in value)
      if (isComponent && /^[A-Z]/.test(name) && !names.has(value)) {
        names.set(value, { name, module })
      }
    }
  }
  return names
}

const CODE = Symbol("code")

type WithCode = { [CODE]?: string }

/**
 * A handler the preview runs, written in code as `source`
 * (`onClick={() => save()}`). Functions without one are left out of the code.
 */
export function withCode<Fn extends (...args: never[]) => unknown>(
  source: string,
  fn: Fn
): Fn {
  return Object.assign(fn, { [CODE]: source })
}

const MAX_LITERAL_LENGTH = 60

/**
 * A value as a JS literal: on one line while it is short, otherwise one
 * item or entry per line, as a formatter writes data.
 */
function formatLiteral(value: unknown): string {
  if (typeof value === "string") return JSON.stringify(value)
  if (typeof value !== "object" || value === null) return String(value)
  const isArray = Array.isArray(value)
  const items = isArray
    ? value.map(formatLiteral)
    : Object.entries(value).map(([key, entry]) => {
        const name = /^[A-Za-z_$][\w$]*$/.test(key) ? key : JSON.stringify(key)
        return `${name}: ${formatLiteral(entry)}`
      })
  const [open, close] = isArray ? ["[", "]"] : ["{ ", " }"]
  if (!items.length) return isArray ? "[]" : "{}"
  const inline = `${open}${items.join(", ")}${close}`
  if (!inline.includes("\n") && inline.length <= MAX_LITERAL_LENGTH)
    return inline
  const lines = items.map((item) => `  ${item.replaceAll("\n", "\n  ")},`)
  return `${open.trim()}\n${lines.join("\n")}\n${close.trim()}`
}

export class UnknownComponentError extends Error {
  constructor(type: unknown) {
    const label =
      typeof type === "function" ? type.name || "anonymous" : String(type)
    super(`The playground renders ${label}, which no module exports.`)
    this.name = "UnknownComponentError"
  }
}

type Writer = {
  names: ExportNames
  imports: Map<string, Set<string>>
}

function formatProp(writer: Writer, name: string, value: unknown) {
  if (value === undefined || value === null) return undefined
  if (value === true) return name
  if (typeof value === "string" && !value.includes('"')) {
    return `${name}="${value}"`
  }
  if (typeof value === "function") {
    const source = (value as WithCode)[CODE]
    return source ? `${name}={${source}}` : undefined
  }
  if (React.isValidElement(value)) {
    return `${name}={${writeNode(writer, value).replace(/\n\s*/g, " ")}}`
  }
  return `${name}={${formatLiteral(value)}}`
}

function getTagName(writer: Writer, type: unknown) {
  if (typeof type === "string") return type
  const exported = writer.names.get(type)
  if (!exported) throw new UnknownComponentError(type)
  const names = writer.imports.get(exported.module) ?? new Set<string>()
  names.add(exported.name)
  writer.imports.set(exported.module, names)
  return exported.name
}

function writeChildren(writer: Writer, children: unknown): string[] {
  // A render function as children (`{(item) => …}`) is written from its code.
  if (typeof children === "function") {
    const source = (children as WithCode)[CODE]
    return source ? [`{${source}}`] : []
  }
  return React.Children.toArray(children as React.ReactNode).flatMap(
    (child) => {
      if (typeof child === "string" || typeof child === "number") {
        return [String(child)]
      }
      const written = writeNode(writer, child)
      return written ? [written] : []
    }
  )
}

function writeNode(writer: Writer, node: React.ReactNode): string {
  if (!React.isValidElement<Record<string, unknown>>(node)) {
    if (typeof node === "string" || typeof node === "number") {
      return String(node)
    }
    return ""
  }
  // `ref` is a prop in React 19, and never part of an example.
  const { children, ref: _ref, ...props } = node.props
  if (node.type === React.Fragment) {
    return writeChildren(writer, children).join("\n")
  }
  const tag = getTagName(writer, node.type)
  const attributes = Object.entries(props).flatMap(([name, value]) => {
    const written = formatProp(writer, name, value)
    return written ? [written] : []
  })
  const lines = writeChildren(writer, children)
  return formatElement(
    tag,
    attributes,
    lines.length ? lines.join("\n") : undefined
  )
}

export type WrittenJsx = {
  jsx: string
  /** Module → the names imported from it, sorted, modules in first use. */
  imports: Record<string, string[]>
}

/** The element as JSX, and what it imports. */
export function writeJsx(
  element: React.ReactNode,
  names: ExportNames
): WrittenJsx {
  const writer: Writer = { names, imports: new Map() }
  const jsx = writeNode(writer, element)
  const imports = Object.fromEntries(
    [...writer.imports].map(([module, used]) => [module, [...used].sort()])
  )
  return { jsx, imports }
}
