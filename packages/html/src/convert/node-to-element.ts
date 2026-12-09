import type { ComponentSpec, Manifest } from "../manifest"
import { isOpenable } from "../manifest"
import { coerceAttribute, parseJson, parseStyle } from "./coerce"
import {
  findClosestName,
  getAttributeName,
  getPropName,
  isComponentTag,
  KIT_PREFIX,
} from "./names"

/** A DOM subtree as plain data, so conversion runs and is tested without a browser. */
export type SourceNode =
  | { type: "text"; text: string }
  | {
      type: "element"
      tag: string
      attributes: ReadonlyArray<readonly [string, string]>
      children: readonly SourceNode[]
    }

export type SourceElement = Extract<SourceNode, { type: "element" }>

export type Described =
  | { type: "text"; text: string }
  | { type: "fragment"; children: Described[] }
  | {
      type: "host"
      tag: string
      props: Record<string, unknown>
      children: Described[]
    }
  | {
      type: "component"
      tag: string
      spec: ComponentSpec
      props: Record<string, unknown>
      slots: Record<string, Described>
      children: Described[]
      /** The `id` that `wf-open`, `wf-close` and `wf-toggle` address. */
      controlId?: string
    }
  | { type: "icon"; props: Record<string, unknown> }
  | { type: "block"; name: string; exportName: string; item: string }
  | { type: "error"; tag: string; message: string }

export type Diagnostic = {
  severity: "warning" | "error"
  tag: string
  message: string
}

export type Conversion = { nodes: Described[]; diagnostics: Diagnostic[] }

export const ICON_TAG = "fab-icon"
export const BLOCK_TAG = "fab-block"

const HTML_BOOLEAN_ATTRIBUTES = new Set([
  "allowfullscreen",
  "autofocus",
  "checked",
  "default",
  "disabled",
  "formnovalidate",
  "hidden",
  "inert",
  "loop",
  "multiple",
  "muted",
  "novalidate",
  "open",
  "playsinline",
  "readonly",
  "required",
  "reversed",
  "selected",
])

const HOST_PROP_NAMES: Readonly<Record<string, string>> = {
  autocomplete: "autoComplete",
  autofocus: "autoFocus",
  checked: "defaultChecked",
  colspan: "colSpan",
  contenteditable: "contentEditable",
  crossorigin: "crossOrigin",
  enctype: "encType",
  maxlength: "maxLength",
  minlength: "minLength",
  novalidate: "noValidate",
  readonly: "readOnly",
  rowspan: "rowSpan",
  spellcheck: "spellCheck",
  srcset: "srcSet",
  tabindex: "tabIndex",
  value: "defaultValue",
}

/** Children where the parser's indentation would be invalid or shift the layout. */
const WHITESPACE_FREE_HOSTS = new Set([
  "colgroup",
  "dl",
  "ol",
  "select",
  "table",
  "tbody",
  "tfoot",
  "thead",
  "tr",
  "ul",
])

type Context = {
  manifest: Manifest
  diagnostics: Diagnostic[]
  knownTags: readonly string[]
}

/** Converts an island's source into descriptions the React adapter renders. */
export function convertNodes(
  nodes: readonly SourceNode[],
  manifest: Manifest,
  options: { knownTags?: readonly string[] } = {}
): Conversion {
  const context: Context = {
    manifest,
    diagnostics: [],
    knownTags: options.knownTags ?? Object.keys(manifest.components),
  }
  return {
    nodes: convertChildren(nodes, context, "root"),
    diagnostics: context.diagnostics,
  }
}

function convertChildren(
  nodes: readonly SourceNode[],
  context: Context,
  parent: "component" | "host" | "root",
  parentTag?: string
) {
  const converted: Described[] = []
  for (const [index, node] of nodes.entries()) {
    if (node.type === "text") {
      const isVerbatim = parentTag === "pre" || parentTag === "textarea"
      if (node.text.trim() === "" && !isVerbatim) {
        const isEdge = index === 0 || index === nodes.length - 1
        const isDropped =
          parent !== "host" ||
          (parentTag !== undefined && WHITESPACE_FREE_HOSTS.has(parentTag)) ||
          isEdge
        if (isDropped) continue
        // The browser collapses a run of whitespace between inline elements to one space.
        converted.push({ type: "text", text: " " })
        continue
      }
      converted.push({ type: "text", text: node.text })
      continue
    }
    converted.push(...convertElement(node, context))
  }
  return converted
}

function convertElement(node: SourceElement, context: Context): Described[] {
  if (node.tag === "script") {
    context.diagnostics.push({
      severity: "warning",
      tag: node.tag,
      message:
        "Scripts inside Fabricator elements don't run. Use wf-* actions, or a JSON script with a slot attribute.",
    })
    return []
  }
  if (node.tag === ICON_TAG) return [convertIcon(node, context)]
  if (node.tag === BLOCK_TAG) return [convertBlock(node, context)]
  if (isComponentTag(node.tag)) return convertComponent(node, context)
  return [convertHost(node, context)]
}

function convertHost(node: SourceElement, context: Context): Described {
  const props: Record<string, unknown> = {}
  const isKit = node.tag.startsWith(KIT_PREFIX)
  for (const [name, value] of node.attributes) {
    if (/^on[a-z]+$/.test(name)) {
      context.diagnostics.push(dropHandler(node.tag, name))
      continue
    }
    if (name === "style") {
      props.style = parseStyle(value)
      continue
    }
    if (isKit) {
      props[name === "class" ? "className" : name] = value
      continue
    }
    if (name === "class") props.className = value
    else if (name === "for") props.htmlFor = value
    else if (HTML_BOOLEAN_ATTRIBUTES.has(name))
      props[HOST_PROP_NAMES[name] ?? name] = value !== "false"
    else props[HOST_PROP_NAMES[name] ?? name] = value
  }
  if (node.tag === "template") {
    return {
      type: "fragment",
      children: convertChildren(node.children, context, "host"),
    }
  }
  return {
    type: "host",
    tag: node.tag,
    props,
    children: convertChildren(node.children, context, "host", node.tag),
  }
}

function convertComponent(node: SourceElement, context: Context): Described[] {
  const spec = context.manifest.components[node.tag]
  if (!spec) {
    const suggestion = findClosestName(node.tag, [
      ...context.knownTags,
      ICON_TAG,
      BLOCK_TAG,
    ])
    const message = `Unknown element <${node.tag}>.${suggestion ? ` Did you mean <${suggestion}>?` : ""}`
    context.diagnostics.push({ severity: "error", tag: node.tag, message })
    return [{ type: "error", tag: node.tag, message }]
  }

  const props: Record<string, unknown> = {}
  let controlId: string | undefined
  for (const [name, value] of node.attributes) {
    if (name === "slot") continue
    if (name.startsWith(KIT_PREFIX)) {
      props[name] = value
      continue
    }
    if (name === "style") {
      props.style = parseStyle(value)
      continue
    }
    const prop = getPropName(name)
    if (/^on[a-z]+$/.test(name)) {
      context.diagnostics.push(dropHandler(node.tag, name))
      continue
    }
    if (prop === "id" && isOpenable(spec)) controlId = value
    const propSpec = spec.props[prop]
    if (!propSpec) {
      const near = findClosestName(prop, Object.keys(spec.props))
      if (near && near !== prop && prop.length > 3)
        context.diagnostics.push({
          severity: "warning",
          tag: node.tag,
          message: `<${node.tag}> has no "${name}" attribute. Did you mean "${getAttributeName(near)}"?`,
        })
    }
    const coerced = coerceAttribute(value, propSpec)
    if (!coerced.ok)
      context.diagnostics.push({
        severity: "warning",
        tag: node.tag,
        message: `<${node.tag} ${name}> ${coerced.problem}.`,
      })
    if (coerced.value !== undefined) props[prop] = coerced.value
  }

  const slots: Record<string, Described> = {}
  const content: SourceNode[] = []
  for (const child of node.children) {
    const slot =
      child.type === "element"
        ? child.attributes.find(([name]) => name === "slot")?.[1]
        : undefined
    if (child.type !== "element" || slot === undefined) {
      content.push(child)
      continue
    }
    const prop = getPropName(slot)
    if (child.tag === "script") {
      const parsed = parseJson(collectText(child))
      if (parsed.ok) props[prop] = parsed.value
      else
        context.diagnostics.push({
          severity: "error",
          tag: node.tag,
          message: `<${node.tag}> slot "${slot}" ${parsed.problem}.`,
        })
      continue
    }
    const [described] = convertElement(child, context)
    if (described) slots[prop] = described
  }

  const hasContent = content.some(
    (child) => child.type === "element" || child.text.trim() !== ""
  )
  if (spec.isChildless && hasContent) {
    context.diagnostics.push({
      severity: "warning",
      tag: node.tag,
      message: `<${node.tag}> takes no children, so what follows it was moved out. Close it with </${node.tag}> instead of writing <${node.tag} />.`,
    })
    return [
      {
        type: "component",
        tag: node.tag,
        spec,
        props,
        slots,
        children: [],
        controlId,
      },
      ...convertChildren(content, context, "root"),
    ]
  }

  return [
    {
      type: "component",
      tag: node.tag,
      spec,
      props,
      slots,
      children: convertChildren(content, context, "component"),
      controlId,
    },
  ]
}

function convertIcon(node: SourceElement, context: Context): Described {
  const props: Record<string, unknown> = {}
  for (const [name, value] of node.attributes) {
    if (name === "slot") continue
    if (name === "style") props.style = parseStyle(value)
    else if (name === "stroke-width") props.strokeWidth = Number(value)
    else if (name === "size") props.size = Number(value) || value
    else props[getPropName(name)] = value
  }
  if (typeof props.name !== "string" || props.name === "") {
    const message = `<${ICON_TAG}> needs a name, such as name="house".`
    context.diagnostics.push({ severity: "error", tag: ICON_TAG, message })
    return { type: "error", tag: ICON_TAG, message }
  }
  return { type: "icon", props }
}

function convertBlock(node: SourceElement, context: Context): Described {
  const name = node.attributes.find(([attribute]) => attribute === "name")?.[1]
  const block = name ? context.manifest.blocks[name] : undefined
  if (!name || !block) {
    const suggestion = name
      ? findClosestName(name, Object.keys(context.manifest.blocks))
      : undefined
    const message = name
      ? `Unknown block "${name}".${suggestion ? ` Did you mean "${suggestion}"?` : ""}`
      : `<${BLOCK_TAG}> needs a name, such as name="sidebar-07".`
    context.diagnostics.push({ severity: "error", tag: BLOCK_TAG, message })
    return { type: "error", tag: BLOCK_TAG, message }
  }
  return { type: "block", name, exportName: block.name, item: name }
}

function dropHandler(tag: string, attribute: string): Diagnostic {
  return {
    severity: "warning",
    tag,
    message: `<${tag} ${attribute}> was dropped: inline handlers don't run in Fabricator elements. Use wf-open, wf-close, wf-toggle or wf-toast.`,
  }
}

function collectText(node: SourceNode): string {
  if (node.type === "text") return node.text
  return node.children.map(collectText).join("")
}

/** Every chunk an island needs before it can render. */
export function collectItems(nodes: readonly Described[]) {
  const items = new Set<string>()
  const visit = (node: Described) => {
    if (node.type === "component") {
      items.add(node.spec.item)
      Object.values(node.slots).forEach(visit)
    }
    if (node.type === "block") items.add(`block:${node.item}`)
    if ("children" in node) node.children.forEach(visit)
  }
  nodes.forEach(visit)
  return items
}
