// What a wireframe's element is made of: a component's name, its props and
// what's inside, as plain data. The canvas draws it with the real components,
// and it prints as JSX for an app or as `fab-*` HTML for a page, so what's on
// the canvas and what's exported can't drift apart.

import { type ReactNode } from "react"

type CanvasMarkupElement = {
  /** A component's name, such as `ItemTitle`, or an HTML tag. */
  tag: string
  props?: Readonly<Record<string, unknown>>
  children?: readonly CanvasMarkup[]
  /** The link it is: pressing it opens what the line from this port goes to. */
  link?: string
  /** Where a component of the app's own is imported from. */
  from?: string
  /** The element it's the outside of, so the canvas can tell where that is. */
  element?: string
  /** What draws it here, for a component of the app's own. */
  draw?: { render(children: ReactNode): ReactNode }["render"]
  /** The classes of the box that component is drawn in. */
  fill?: string
}

type CanvasMarkup = CanvasMarkupElement | string | null

/** Shorthand: `el("Badge", { variant: "info" }, "New")`. */
function el(
  tag: string,
  props: Readonly<Record<string, unknown>> = {},
  ...children: CanvasMarkup[]
): CanvasMarkupElement {
  return { tag, props, children }
}

function isMarkup(value: unknown): value is CanvasMarkupElement {
  return (
    typeof value === "object" &&
    value !== null &&
    "tag" in value &&
    typeof value.tag === "string"
  )
}

/** `ItemTitle` as `item-title`, `BottomNavItem` as `bottom-nav-item`. */
function getKebab(name: string) {
  return name.replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase()
}

/** `shopping-bag` as `ShoppingBag`; what an identifier can't hold is dropped. */
function getPascal(name: string) {
  return name
    .normalize("NFKD")
    .split(/[^\p{L}\p{N}]+/u)
    .map((word) => word.replace(/[^A-Za-z0-9]/g, ""))
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join("")
}

/** Words as part of an address: "Pay now" is `pay-now`. */
function getSlug(text: string) {
  return text
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-|-$/g, "")
}

/** The one of these names, or the first numbered one, that isn't taken. */
function getFreeName(name: string, taken: Set<string>, joint = "") {
  let free = name
  for (let count = 2; taken.has(free); count += 1)
    free = `${name}${joint}${count}`
  taken.add(free)
  return free
}

const LINE = 80
const isComponent = (tag: string) => /^[A-Z]/.test(tag)

// MARK: JSX

/** The registry items whose files hold the components a wireframe uses. */
const COMPONENT_FILES = [
  "alert",
  "avatar",
  "badge",
  "bottom-nav",
  "button",
  "card",
  "checkbox",
  "field",
  "input",
  "item",
  "progress",
  "select",
  "separator",
  "switch",
  "table",
  "tabs",
  "text",
  "textarea",
]

function getComponentFile(tag: string) {
  const name = getKebab(tag)
  return COMPONENT_FILES.filter(
    (file) => name === file || name.startsWith(`${file}-`)
  ).sort((a, b) => b.length - a.length)[0]
}

type CanvasCodeOptions = {
  /** Where a component is imported from, by its item's name. */
  getImport?: (item: string) => string
  /** Where icons are imported from. */
  icons?: string
}

/** A prop written as the code it is, not as a value. */
class JsxCode {
  readonly code: string

  constructor(code: string) {
    this.code = code
  }
}

type JsxPrinter = {
  /** The names each module gives. */
  imports: Map<string, Set<string>>
  options: Required<CanvasCodeOptions>
  getHref: (link: string) => string | undefined
}

/** What the package installs under, in a new project. */
const PACKAGE_IMPORTS: Required<CanvasCodeOptions> = {
  getImport: (item) => `@fab-js/react/${item}`,
  icons: "@fab-js/icons",
}

function addImport({ imports }: JsxPrinter, module: string, name: string) {
  const names = imports.get(module) ?? new Set()
  imports.set(module, names.add(name))
}

/** Words between tags, in braces when JSX would read them as something else. */
function printJsxText(text: string) {
  return /[{}<>&]|^\s|\s$|\n/.test(text) ? `{${JSON.stringify(text)}}` : text
}

function printJsxValue(value: unknown, printer: JsxPrinter): string {
  if (value instanceof JsxCode) return value.code
  if (isMarkup(value)) return printJsxElement(value, printer).join("\n")
  // Keys that are plain names read better without quotes.
  return JSON.stringify(value, null, 1)
    .replace(/\n\s*/g, " ")
    .replace(/"([A-Za-z_]\w*)":/g, "$1:")
}

function printJsxProps(
  props: Readonly<Record<string, unknown>>,
  printer: JsxPrinter
) {
  return Object.entries(props).flatMap(([name, value]) => {
    if (value === undefined || value === null || value === false) return []
    if (value === true) return [name]
    if (typeof value === "string" && !/["\\\n&]/.test(value))
      return [`${name}="${value}"`]
    return [`${name}={${printJsxValue(value, printer)}}`]
  })
}

/** An element as lines, on one when it fits. */
function printJsxElement(
  element: CanvasMarkupElement,
  printer: JsxPrinter
): string[] {
  const linked = getLinkedJsx(element, printer)
  const { tag, props = {}, children = [], from } = linked
  if (tag === "Icon") {
    const name = `${getPascal(String(props.name))}Icon`
    addImport(printer, printer.options.icons, name)
    const { name: _, ...rest } = props
    return [`<${[name, ...printJsxProps(rest, printer)].join(" ")} />`]
  }
  const file = getComponentFile(tag)
  if (from) addImport(printer, from, tag)
  else if (isComponent(tag) && file)
    addImport(printer, printer.options.getImport(file), tag)

  const attributes = printJsxProps(props, printer)
  const inner = children.flatMap((child) =>
    child === null
      ? []
      : typeof child === "string"
        ? [printJsxText(child)]
        : printJsxElement(child, printer)
  )
  const end = inner.length === 0 ? " />" : ">"
  const start = `<${[tag, ...attributes].join(" ")}${end}`
  const opening =
    start.length <= LINE && !start.includes("\n")
      ? [start]
      : [`<${tag}`, ...attributes.flatMap(indentLines), end.trim()]
  if (inner.length === 0) return opening
  const only = inner[0]
  const whole = `${opening[0]}${only}</${tag}>`
  if (
    opening.length === 1 &&
    inner.length === 1 &&
    only !== undefined &&
    !only.startsWith("<") &&
    whole.length <= LINE
  )
    return [whole]
  return [...opening, ...inner.flatMap(indentLines), `</${tag}>`]
}

function indentLines(text: string) {
  return text.split("\n").map((line) => `  ${line}`)
}

/** A link in an app: an anchor that looks like the button it was drawn as. */
function getLinkedJsx(
  element: CanvasMarkupElement,
  printer: JsxPrinter
): CanvasMarkupElement {
  const { tag, props = {}, link } = element
  const href = link === undefined ? undefined : printer.getHref(link)
  if (href === undefined) return element
  if (tag === "BottomNavItem")
    return { ...element, tag: "BottomNavLink", props: { href, ...props } }
  if (tag !== "Button")
    return { ...element, props: { ...props, render: el("a", { href }) } }
  addImport(printer, printer.options.getImport("button"), "buttonVariants")
  const { variant, size, className, ...rest } = props
  const look = Object.entries({ variant, size, className })
    .filter(([, value]) => value !== undefined)
    .map(([name, value]) => `${name}: ${JSON.stringify(value)}`)
  return {
    ...element,
    tag: "a",
    props: {
      href,
      className: new JsxCode(`buttonVariants({ ${look.join(", ")} })`),
      ...rest,
    },
  }
}

type CanvasMarkupPage = {
  /** What it's called, for a component's name or an address. */
  name: string
  /** Said above the component, such as its path. */
  note?: string
  markup: CanvasMarkupElement
  /** Where a link on it goes: a path, or nothing for one that opens nothing. */
  getHref?: (link: string) => string | undefined
}

const NOWHERE = () => undefined

/** Pages as one file of React components, with what they import. */
function printJsx(
  pages: readonly CanvasMarkupPage[],
  options: CanvasCodeOptions = {}
): string {
  const shared = {
    imports: new Map<string, Set<string>>(),
    options: { ...PACKAGE_IMPORTS, ...options },
  }
  const taken = new Set<string>()
  const components = pages.map(({ name, note, markup, getHref = NOWHERE }) => {
    const words = getPascal(name).replace(/^\d+/, "")
    const own = words.endsWith("Screen") ? words : `${words}Screen`
    const body = printJsxElement(markup, { ...shared, getHref }).map(
      (line) => `    ${line}`
    )
    return [
      ...(note ? [`/** ${note.replaceAll("*/", "* /")} */`] : []),
      `export function ${getFreeName(own, taken)}() {`,
      "  return (",
      ...body,
      "  )",
      "}",
    ].join("\n")
  })
  const imports = [...shared.imports]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([module, names]) => {
      const list = [...names].sort((a, b) => a.localeCompare(b))
      const from = `from ${JSON.stringify(module)}`
      const line = `import { ${list.join(", ")} } ${from}`
      return line.length <= LINE
        ? line
        : `import {\n${list.map((name) => `  ${name},`).join("\n")}\n} ${from}`
    })
  return `${[imports.join("\n"), ...components].filter(Boolean).join("\n\n")}\n`
}

// MARK: HTML

const HTML_NAMES: Record<string, string> = {
  className: "class",
  htmlFor: "for",
  tabIndex: "tabindex",
}

/** Tags the HTML standard closes by themselves; every other one needs an end. */
const VOID_TAGS = new Set(["img", "input", "br", "hr"])

function escapeHtml(text: string) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
}

function printHtmlProp(name: string, value: unknown): string | null {
  if (value === undefined || value === null) return null
  const attribute =
    HTML_NAMES[name] ?? (/^(aria|data)-/.test(name) ? name : getKebab(name))
  if (value === true) return attribute
  if (typeof value === "object")
    return `${attribute}='${escapeHtml(JSON.stringify(value)).replaceAll("'", "&#39;")}'`
  const text = typeof value === "string" ? value : JSON.stringify(value)
  return `${attribute}="${escapeHtml(text).replaceAll('"', "&quot;")}"`
}

/** An element of `@fabricator-ui/html` as lines, on one when it fits. */
function printHtmlElement(
  element: CanvasMarkupElement,
  getHref: (link: string) => string | undefined
): string[] {
  const { tag, props: own = {}, children = [], link, from } = element
  // The page can't draw a component it doesn't have: it says what goes there.
  if (from)
    return [`<wf-placeholder label="${escapeHtml(tag)}"></wf-placeholder>`]
  const href = link === undefined ? undefined : getHref(link)
  const isNavItem = tag === "BottomNavItem" && href !== undefined
  const props = isNavItem ? { href, ...own } : own
  const name =
    tag === "Icon" || isComponent(tag)
      ? `fab-${getKebab(isNavItem ? "BottomNavLink" : tag)}`
      : tag
  const attributes: string[] = []
  const inner: string[] = []
  if (href !== undefined && !isNavItem) {
    if (tag === "Button") attributes.push('native-button="false"')
    inner.push(`<a slot="render" href="${escapeHtml(href)}"></a>`)
  }
  for (const [prop, value] of Object.entries(props)) {
    // An element given as a prop is a child with that slot.
    if (isMarkup(value))
      inner.push(
        ...printHtmlElement(
          { ...value, props: { slot: getKebab(prop), ...value.props } },
          getHref
        )
      )
    else {
      const attribute = printHtmlProp(prop, value)
      if (attribute) attributes.push(attribute)
    }
  }
  inner.push(
    ...children.flatMap((child) =>
      child === null
        ? []
        : typeof child === "string"
          ? [escapeHtml(child)]
          : printHtmlElement(child, getHref)
    )
  )
  const start = `<${[name, ...attributes].join(" ")}>`
  if (VOID_TAGS.has(name)) return [start]
  const end = `</${name}>`
  if (inner.length === 0) return [`${start}${end}`]
  const whole = `${start}${inner[0]}${end}`
  if (inner.length === 1 && whole.length <= LINE) return [whole]
  return [start, ...inner.flatMap(indentLines), end]
}

/**
 * Pages as one HTML page that shows them one at a time, so its links work
 * without a script of ours: the first, or the one the address names.
 */
function printHtml(
  pages: readonly (CanvasMarkupPage & { id: string })[],
  title: string
): string {
  const sections = pages.flatMap(({ id, name, markup, getHref = NOWHERE }) => [
    `<section id="${escapeHtml(id)}" aria-label="${escapeHtml(name).replaceAll('"', "&quot;")}" data-screen>`,
    ...printHtmlElement(markup, getHref).flatMap(indentLines),
    "</section>",
  ])
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${escapeHtml(title)}</title>
    <style>
      :not(:defined) {
        visibility: hidden;
      }
      [data-screen]:not(:target) {
        display: none;
      }
      body:not(:has([data-screen]:target)) [data-screen]:first-of-type {
        display: block;
      }
    </style>
    <script type="module" src="https://fabricator.sharphaw.com/html.js"></script>
  </head>
  <body>
${sections.map((line) => `    ${line}`).join("\n")}
  </body>
</html>
`
}

export {
  COMPONENT_FILES,
  el,
  getComponentFile,
  getFreeName,
  getSlug,
  isMarkup,
  printHtml,
  printJsx,
  type CanvasCodeOptions,
  type CanvasMarkup,
  type CanvasMarkupElement,
  type CanvasMarkupPage,
}
