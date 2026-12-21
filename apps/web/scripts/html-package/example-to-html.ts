import ts from "@typescript/typescript6"

import {
  getAttributeName,
  KIT_PREFIX,
} from "../../../../packages/html/src/convert/names"

export type ResolvedImport =
  { kind: "component"; tag: string } | { kind: "icon"; name: string }

export type ImportResolver = (
  moduleSpecifier: string,
  importedName: string
) => ResolvedImport | undefined

export type ExampleConversion =
  | {
      ok: true
      html: string
      /** Component tags the example uses. */
      tags: Set<string>
      /** Component tags it gives children, so they are not childless. */
      tagsWithChildren: Set<string>
    }
  | { ok: false; reason: string }

type HtmlNode =
  | { type: "text"; text: string }
  | {
      type: "element"
      tag: string
      attributes: Array<[string, string | true]>
      children: HtmlNode[]
    }

type Value =
  string | number | boolean | null | Value[] | { [key: string]: Value }

class Unsupported extends Error {}

/**
 * Converts a docs example to the HTML that renders it with @fabricator-ui/html,
 * or says why it can't: state, handlers, logic and local components have no
 * HTML form. Literal data, `.map` over literal arrays and JSX props convert.
 */
export function convertExample(
  source: string,
  fileName: string,
  resolveImport: ImportResolver
): ExampleConversion {
  const file = ts.createSourceFile(
    fileName,
    source,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX
  )
  try {
    const converter = new Converter(file, resolveImport)
    const nodes = converter.run()
    return {
      ok: true,
      html: printNodes(nodes, 0).trimEnd() + "\n",
      tags: converter.tags,
      tagsWithChildren: converter.tagsWithChildren,
    }
  } catch (error) {
    if (error instanceof Unsupported)
      return { ok: false, reason: error.message }
    throw error
  }
}

class Converter {
  readonly tags = new Set<string>()
  readonly tagsWithChildren = new Set<string>()
  private readonly imports = new Map<string, ResolvedImport | "other">()
  private readonly constants = new Map<string, Value>()

  constructor(
    private readonly file: ts.SourceFile,
    private readonly resolveImport: ImportResolver
  ) {}

  run(): HtmlNode[] {
    let component: ts.FunctionDeclaration | undefined
    for (const statement of this.file.statements) {
      if (ts.isImportDeclaration(statement)) {
        this.readImport(statement)
        continue
      }
      if (ts.isVariableStatement(statement)) {
        this.readConstants(statement, this.constants)
        continue
      }
      if (ts.isFunctionDeclaration(statement)) {
        const isExported = statement.modifiers?.some(
          (modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword
        )
        if (isExported && !component) component = statement
        continue
      }
      if (
        ts.isTypeAliasDeclaration(statement) ||
        ts.isInterfaceDeclaration(statement)
      )
        continue
      if (ts.isExpressionStatement(statement)) {
        const expression = statement.expression
        if (ts.isStringLiteral(expression)) continue
      }
      throw new Unsupported("has module-level logic")
    }
    if (!component?.body) throw new Unsupported("exports no component")
    if (component.parameters.length > 0) throw new Unsupported("takes props")

    const scope = new Map(this.constants)
    for (const statement of component.body.statements) {
      if (ts.isVariableStatement(statement)) {
        this.readConstants(statement, scope)
        continue
      }
      if (ts.isReturnStatement(statement) && statement.expression)
        return this.convertExpressionToNodes(statement.expression, scope)
      throw new Unsupported("uses state, hooks or logic")
    }
    throw new Unsupported("returns nothing")
  }

  private readImport(statement: ts.ImportDeclaration) {
    const clause = statement.importClause
    if (!clause || clause.isTypeOnly) return
    const specifier = (statement.moduleSpecifier as ts.StringLiteral).text
    if (clause.name) this.imports.set(clause.name.text, "other")
    const bindings = clause.namedBindings
    if (!bindings) return
    if (ts.isNamespaceImport(bindings)) {
      this.imports.set(bindings.name.text, "other")
      return
    }
    for (const element of bindings.elements) {
      if (element.isTypeOnly) continue
      const imported = (element.propertyName ?? element.name).text
      this.imports.set(
        element.name.text,
        this.resolveImport(specifier, imported) ?? "other"
      )
    }
  }

  private readConstants(
    statement: ts.VariableStatement,
    scope: Map<string, Value>
  ) {
    if (!(statement.declarationList.flags & ts.NodeFlags.Const))
      throw new Unsupported("uses let or var")
    for (const declaration of statement.declarationList.declarations) {
      if (
        declaration.initializer &&
        ts.isCallExpression(skipWrappers(declaration.initializer))
      )
        throw new Unsupported("uses state, hooks or logic")
      if (!ts.isIdentifier(declaration.name) || !declaration.initializer)
        throw new Unsupported("destructures a value")
      scope.set(
        declaration.name.text,
        this.evaluate(declaration.initializer, scope)
      )
    }
  }

  private evaluate(
    expression: ts.Expression,
    scope: Map<string, Value>
  ): Value {
    const node = skipWrappers(expression)
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node))
      return node.text
    if (ts.isNumericLiteral(node)) return Number(node.text)
    if (
      ts.isPrefixUnaryExpression(node) &&
      node.operator === ts.SyntaxKind.MinusToken &&
      ts.isNumericLiteral(node.operand)
    )
      return -Number(node.operand.text)
    if (node.kind === ts.SyntaxKind.TrueKeyword) return true
    if (node.kind === ts.SyntaxKind.FalseKeyword) return false
    if (node.kind === ts.SyntaxKind.NullKeyword) return null
    if (ts.isArrayLiteralExpression(node))
      return node.elements.map((element) => this.evaluate(element, scope))
    if (ts.isObjectLiteralExpression(node)) {
      const object: Record<string, Value> = {}
      for (const property of node.properties) {
        if (ts.isShorthandPropertyAssignment(property)) {
          object[property.name.text] = this.lookup(property.name, scope)
          continue
        }
        if (!ts.isPropertyAssignment(property))
          throw new Unsupported("has an object with methods or spreads")
        const key =
          ts.isIdentifier(property.name) || ts.isStringLiteral(property.name)
            ? property.name.text
            : undefined
        if (key === undefined) throw new Unsupported("has a computed key")
        object[key] = this.evaluate(property.initializer, scope)
      }
      return object
    }
    if (ts.isIdentifier(node)) return this.lookup(node, scope)
    if (ts.isPropertyAccessExpression(node)) {
      const target = this.evaluate(node.expression, scope)
      if (target && typeof target === "object" && !Array.isArray(target)) {
        const value = target[node.name.text]
        return value === undefined ? null : value
      }
      throw new Unsupported("reads a property of a non-literal value")
    }
    if (ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node))
      throw new Unsupported("keeps JSX in data")
    throw new Unsupported(`computes a value (${ts.SyntaxKind[node.kind]})`)
  }

  private lookup(identifier: ts.Identifier, scope: Map<string, Value>) {
    if (identifier.text === "undefined") return null
    const value = scope.get(identifier.text)
    if (value === undefined)
      throw new Unsupported(`uses ${identifier.text}, which isn't literal data`)
    return value
  }

  private convertExpressionToNodes(
    expression: ts.Expression,
    scope: Map<string, Value>
  ): HtmlNode[] {
    const node = skipWrappers(expression)
    if (ts.isJsxFragment(node))
      return this.convertChildren(node.children, scope, undefined)
    if (ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node))
      return [this.convertElement(node, scope)]
    if (ts.isCallExpression(node)) return this.unrollMap(node, scope)
    const value = this.evaluate(node, scope)
    if (typeof value === "string" || typeof value === "number")
      return [{ type: "text", text: String(value) }]
    if (value === null || typeof value === "boolean") return []
    throw new Unsupported("renders a non-text value")
  }

  private unrollMap(call: ts.CallExpression, scope: Map<string, Value>) {
    const callee = call.expression
    const [callback] = call.arguments
    if (
      !ts.isPropertyAccessExpression(callee) ||
      callee.name.text !== "map" ||
      !callback ||
      !(ts.isArrowFunction(callback) || ts.isFunctionExpression(callback))
    )
      throw new Unsupported("calls a function")
    const list = this.evaluate(callee.expression, scope)
    if (!Array.isArray(list)) throw new Unsupported("maps over a non-array")
    const [itemParameter, indexParameter] = callback.parameters
    const body = callback.body
    const [onlyStatement] = ts.isBlock(body) ? body.statements : []
    const returned = ts.isBlock(body)
      ? body.statements.length === 1 &&
        onlyStatement !== undefined &&
        ts.isReturnStatement(onlyStatement) &&
        onlyStatement.expression
      : body
    if (!returned) throw new Unsupported("maps with logic")
    return list.flatMap((item, index) => {
      const inner = new Map(scope)
      if (itemParameter) bindParameter(itemParameter.name, item, inner)
      if (indexParameter && ts.isIdentifier(indexParameter.name))
        inner.set(indexParameter.name.text, index)
      return this.convertExpressionToNodes(returned, inner)
    })
  }

  private convertElement(
    element: ts.JsxElement | ts.JsxSelfClosingElement,
    scope: Map<string, Value>
  ): HtmlNode {
    const opening = ts.isJsxElement(element) ? element.openingElement : element
    const tagName = opening.tagName
    if (!ts.isIdentifier(tagName))
      throw new Unsupported("uses a namespaced or member tag")
    const name = tagName.text
    const isHost = /^[a-z]/.test(name)
    const resolved = isHost ? undefined : this.imports.get(name)
    if (resolved === "other" || (!isHost && resolved === undefined))
      throw new Unsupported(`uses <${name}>, which isn't a registry component`)

    const tag = isHost
      ? name
      : resolved?.kind === "component"
        ? resolved.tag
        : "fab-icon"
    const attributes: Array<[string, string | true]> = []
    const slots: HtmlNode[] = []
    if (resolved?.kind === "icon") attributes.push(["name", resolved.name])
    if (resolved?.kind === "component") this.tags.add(resolved.tag)

    for (const attribute of opening.attributes.properties) {
      if (!ts.isJsxAttribute(attribute)) throw new Unsupported("spreads props")
      const prop = attribute.name.getText(this.file)
      if (prop === "key") continue
      if (/^on[A-Z]/.test(prop)) throw new Unsupported("has an event handler")
      const initializer = attribute.initializer
      if (!initializer) {
        attributes.push([htmlAttributeName(prop, tag), true])
        continue
      }
      if (ts.isStringLiteral(initializer)) {
        attributes.push([htmlAttributeName(prop, tag), initializer.text])
        continue
      }
      if (!ts.isJsxExpression(initializer) || !initializer.expression)
        throw new Unsupported(`has an unusual ${prop} value`)
      const expression = skipWrappers(initializer.expression)
      if (
        ts.isJsxElement(expression) ||
        ts.isJsxSelfClosingElement(expression) ||
        ts.isJsxFragment(expression)
      ) {
        if (isHost) throw new Unsupported("passes JSX to an HTML element")
        const nodes = this.convertExpressionToNodes(expression, scope)
        const slot = getAttributeName(prop)
        if (nodes.length === 1 && nodes[0]?.type === "element") {
          nodes[0].attributes.unshift(["slot", slot])
          slots.push(nodes[0])
        } else
          slots.push({
            type: "element",
            tag: "template",
            attributes: [["slot", slot]],
            children: nodes,
          })
        continue
      }
      const value = this.evaluate(expression, scope)
      if (prop === "style") {
        if (!value || typeof value !== "object" || Array.isArray(value))
          throw new Unsupported("has a non-object style")
        attributes.push(["style", toCssText(value)])
        continue
      }
      if (value === null) continue
      if (typeof value === "boolean") {
        if (value) attributes.push([htmlAttributeName(prop, tag), true])
        else if (!isHost)
          attributes.push([htmlAttributeName(prop, tag), "false"])
        continue
      }
      attributes.push([
        htmlAttributeName(prop, tag),
        typeof value === "object" ? JSON.stringify(value) : String(value),
      ])
    }

    const children = ts.isJsxElement(element)
      ? this.convertChildren(element.children, scope, tag)
      : []
    if (!isHost && resolved?.kind === "component" && children.length > 0)
      this.tagsWithChildren.add(resolved.tag)
    return {
      type: "element",
      tag,
      attributes,
      children: [...slots, ...children],
    }
  }

  private convertChildren(
    children: ts.NodeArray<ts.JsxChild>,
    scope: Map<string, Value>,
    parentTag: string | undefined
  ): HtmlNode[] {
    const nodes: HtmlNode[] = []
    for (const child of children) {
      if (ts.isJsxText(child)) {
        const text = normalizeJsxText(child.text)
        if (text) nodes.push({ type: "text", text })
        continue
      }
      if (ts.isJsxExpression(child)) {
        if (!child.expression) continue
        nodes.push(...this.convertExpressionToNodes(child.expression, scope))
        continue
      }
      if (ts.isJsxFragment(child)) {
        nodes.push(...this.convertChildren(child.children, scope, parentTag))
        continue
      }
      nodes.push(this.convertElement(child, scope))
    }
    return mergeText(nodes)
  }
}

function bindParameter(
  name: ts.BindingName,
  value: Value,
  scope: Map<string, Value>
) {
  if (ts.isIdentifier(name)) {
    scope.set(name.text, value)
    return
  }
  if (
    ts.isObjectBindingPattern(name) &&
    value &&
    typeof value === "object" &&
    !Array.isArray(value)
  ) {
    for (const element of name.elements) {
      const key = (element.propertyName ?? element.name).getText()
      if (!ts.isIdentifier(element.name))
        throw new Unsupported("destructures deeply")
      scope.set(element.name.text, value[key] ?? null)
    }
    return
  }
  throw new Unsupported("destructures a non-object")
}

function skipWrappers(expression: ts.Expression): ts.Expression {
  let node = expression
  while (
    ts.isParenthesizedExpression(node) ||
    ts.isAsExpression(node) ||
    ts.isSatisfiesExpression(node) ||
    ts.isNonNullExpression(node)
  )
    node = node.expression
  return node
}

/** JSX's whitespace rule: lines are trimmed and joined, blank lines vanish. */
export function normalizeJsxText(text: string) {
  return decodeEntities(collapseJsxLines(text))
}

const ENTITIES: Readonly<Record<string, string>> = {
  amp: "&",
  apos: "'",
  gt: ">",
  lt: "<",
  nbsp: "\u00a0",
  quot: '"',
}

function decodeEntities(text: string) {
  return text.replace(
    /&(#x[0-9a-f]+|#[0-9]+|[a-z]+);/gi,
    (entity, body: string) => {
      if (body.startsWith("#x"))
        return String.fromCodePoint(Number.parseInt(body.slice(2), 16))
      if (body.startsWith("#"))
        return String.fromCodePoint(Number(body.slice(1)))
      return ENTITIES[body] ?? entity
    }
  )
}

function collapseJsxLines(text: string) {
  if (!text.includes("\n")) return text
  const lines = text.split(/\r\n|\n|\r/)
  return lines
    .map((line, index) => {
      let value = line.replace(/\t/g, " ")
      if (index !== 0) value = value.replace(/^ +/, "")
      if (index !== lines.length - 1) value = value.replace(/ +$/, "")
      return value
    })
    .filter((line) => line !== "")
    .join(" ")
}

function mergeText(nodes: HtmlNode[]) {
  const merged: HtmlNode[] = []
  for (const node of nodes) {
    const previous = merged.at(-1)
    if (node.type === "text" && previous?.type === "text")
      previous.text += node.text
    else merged.push(node)
  }
  return merged
}

const HOST_ATTRIBUTES: Readonly<Record<string, string>> = {
  autoComplete: "autocomplete",
  autoFocus: "autofocus",
  className: "class",
  colSpan: "colspan",
  defaultChecked: "checked",
  defaultValue: "value",
  htmlFor: "for",
  maxLength: "maxlength",
  minLength: "minlength",
  readOnly: "readonly",
  rowSpan: "rowspan",
  spellCheck: "spellcheck",
  srcSet: "srcset",
  tabIndex: "tabindex",
}

const SVG_TAGS = new Set([
  "circle",
  "defs",
  "ellipse",
  "g",
  "line",
  "linearGradient",
  "path",
  "polygon",
  "polyline",
  "rect",
  "stop",
  "svg",
  "text",
])

const SVG_CAMEL_ATTRIBUTES = new Set([
  "viewBox",
  "preserveAspectRatio",
  "gradientUnits",
  "gradientTransform",
])

function htmlAttributeName(prop: string, tag: string) {
  if (prop.startsWith("aria-") || prop.startsWith("data-")) return prop
  if (tag.startsWith("fab-") || tag.startsWith(KIT_PREFIX))
    return getAttributeName(prop)
  const mapped = HOST_ATTRIBUTES[prop]
  if (mapped) return mapped
  if (SVG_TAGS.has(tag))
    return SVG_CAMEL_ATTRIBUTES.has(prop) ? prop : getAttributeName(prop)
  return prop.toLowerCase()
}

const UNITLESS = new Set([
  "flex",
  "flexGrow",
  "flexShrink",
  "fontWeight",
  "lineHeight",
  "opacity",
  "order",
  "zIndex",
  "zoom",
])

function toCssText(style: Record<string, Value>) {
  return Object.entries(style)
    .filter(([, value]) => value !== null)
    .map(([key, value]) => {
      const property = key.startsWith("--")
        ? key
        : key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)
      const text =
        typeof value === "number" && !UNITLESS.has(key) && !key.startsWith("--")
          ? `${value}px`
          : typeof value === "string" || typeof value === "number"
            ? String(value)
            : ""
      return `${property}: ${text}`
    })
    .join("; ")
}

const VOID_TAGS = new Set([
  "area",
  "br",
  "col",
  "embed",
  "hr",
  "img",
  "input",
  "link",
  "meta",
  "source",
  "track",
  "wbr",
])

function escapeText(text: string) {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
}

function printAttribute([name, value]: [string, string | true]) {
  if (value === true) return name
  if (value.includes('"') && !value.includes("'"))
    return `${name}='${value.replace(/&/g, "&amp;")}'`
  return `${name}="${value.replace(/&/g, "&amp;").replace(/"/g, "&quot;")}"`
}

function isInline(nodes: HtmlNode[]) {
  return nodes.every((node) => node.type === "text")
}

function printNodes(nodes: HtmlNode[], depth: number): string {
  const indent = "  ".repeat(depth)
  return nodes
    .map((node) => {
      if (node.type === "text")
        return `${indent}${escapeText(node.text.trim())}\n`
      const attributes = node.attributes.map(printAttribute).join(" ")
      const open = `<${node.tag}${attributes ? ` ${attributes}` : ""}>`
      if (VOID_TAGS.has(node.tag)) return `${indent}${open}\n`
      const close = `</${node.tag}>`
      if (node.children.length === 0) return `${indent}${open}${close}\n`
      if (isInline(node.children)) {
        const text = node.children
          .map((child) => (child.type === "text" ? escapeText(child.text) : ""))
          .join("")
        return `${indent}${open}${text}${close}\n`
      }
      return `${indent}${open}\n${printNodes(node.children, depth + 1)}${indent}${close}\n`
    })
    .join("")
}
