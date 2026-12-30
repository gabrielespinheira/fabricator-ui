// What makes a native item the same component as its web one: exports, variants,
// declared props, slots and placeholders, read from source. check-native-parity
// compares them and reports each gap. See docs/plans/react-native.md.

import {
  Node,
  Project,
  ScriptKind,
  type SourceFile,
  ts,
  type TypeNode,
} from "ts-morph"

export type ComponentShape = {
  exports: string[]
  variants: Record<string, string[]>
  props: string[]
  partProps?: Record<string, string[]>
  slots: string[]
  placeholders: string[]
}

export type ParityGap = {
  kind:
    | "component"
    | "export"
    | "variant"
    | "prop"
    | "slot"
    | "placeholder"
    | "demo"
    | "import"
  name: string
}

// DOM props with a different name on native, or no meaning there.
export const PROP_RENAMES: Record<string, string | null> = {
  onClick: "onPress",
  htmlFor: "nativeID",
  href: null,
}

// Literal markers the CLI resolves at install on web items.
const INSTALL_MARKERS = new Set([
  "cn-menu-target",
  "cn-menu-translucent",
  "cn-font-heading",
  "cn-rtl-flip",
  "cn-logical-sides",
])

const project = new Project({ useInMemoryFileSystem: true })

function parse(source: string): SourceFile {
  return project.createSourceFile("component.tsx", source, {
    overwrite: true,
    scriptKind: ScriptKind.TSX,
  })
}

function getExports(file: SourceFile) {
  return [...file.getExportedDeclarations().keys()].sort()
}

function getVariants(file: SourceFile) {
  const axes: Record<string, Set<string>> = {}
  for (const call of file.getDescendants().filter(Node.isCallExpression)) {
    if (call.getExpression().getText() !== "cva") continue
    const config = call.getArguments()[1]
    if (!config || !Node.isObjectLiteralExpression(config)) continue
    const variants = config.getProperty("variants")
    if (!variants || !Node.isPropertyAssignment(variants)) continue
    const value = variants.getInitializer()
    if (!value || !Node.isObjectLiteralExpression(value)) continue
    for (const axis of value.getProperties()) {
      if (!Node.isPropertyAssignment(axis)) continue
      const options = axis.getInitializer()
      if (!options || !Node.isObjectLiteralExpression(options)) continue
      const name = axis.getName().replace(/^["']|["']$/g, "")
      axes[name] ??= new Set()
      for (const option of options.getProperties()) {
        if (Node.isPropertyAssignment(option)) {
          axes[name].add(option.getName().replace(/^["']|["']$/g, ""))
        }
      }
    }
  }
  return Object.fromEntries(
    Object.entries(axes).map(([axis, values]) => [axis, [...values].sort()])
  )
}

/** Resolve local aliases without expanding host props or nested callback values. */
function getPartProps(file: SourceFile) {
  const parts: Record<string, string[]> = {}
  const props = new Set<string>()
  const exported = new Set(getExports(file))
  const visited = new Set<string>()
  function collect(node: TypeNode) {
    if (Node.isTypeLiteral(node)) {
      for (const member of node.getProperties()) props.add(member.getName())
    } else if (
      Node.isIntersectionTypeNode(node) ||
      Node.isUnionTypeNode(node)
    ) {
      node.getTypeNodes().forEach(collect)
    } else if (Node.isParenthesizedTypeNode(node)) {
      collect(node.getTypeNode())
    } else if (Node.isTypeReference(node)) {
      const name = node.getTypeName().getText()
      if (visited.has(name)) return
      visited.add(name)
      const alias = file.getTypeAlias(name)?.getTypeNode()
      if (alias) collect(alias)
    }
  }
  for (const fn of file.getFunctions()) {
    const name = fn.getName()
    if (!name || !exported.has(name) || !/^[A-Z]/.test(name)) continue
    const node = fn.getParameters()[0]?.getTypeNode()
    if (!node) continue
    props.clear()
    visited.clear()
    collect(node)
    for (const literal of node.getDescendants().filter(Node.isTypeLiteral)) {
      if (!literal.getFirstAncestor(Node.isPropertySignature)) collect(literal)
    }
    parts[name] = [...props].sort()
  }
  return parts
}

export function readComponentShape(source: string): ComponentShape {
  const file = parse(source)
  const partProps = getPartProps(file)
  return {
    exports: getExports(file),
    variants: getVariants(file),
    props: [...new Set(Object.values(partProps).flat())].sort(),
    partProps,
    slots: [
      ...new Set(
        // A part rendered through useRender names its slot in `state.slot`.
        [...source.matchAll(/(?:data-slot"?|\bslot)\s*[=:]\s*"([^"]+)"/g)].map(
          (match) => match[1]
        )
      ),
    ].sort(),
    placeholders: [...new Set(source.match(/\bcn-[a-z][a-z0-9-]*/g) ?? [])]
      .filter((name) => !INSTALL_MARKERS.has(name))
      .sort(),
  }
}

/** What the native item is missing from the web one. Extra is fine: it only adds. */
export function compareShapes(
  web: ComponentShape,
  native: ComponentShape
): ParityGap[] {
  const gaps: ParityGap[] = []
  const missing = (from: string[], to: string[]) =>
    from.filter((name) => !to.includes(name))

  for (const name of missing(web.exports, native.exports)) {
    gaps.push({ kind: "export", name })
  }
  for (const [axis, values] of Object.entries(web.variants)) {
    for (const value of missing(values, native.variants[axis] ?? [])) {
      gaps.push({ kind: "variant", name: `${axis}.${value}` })
    }
  }
  for (const name of web.props) {
    const renamed = name in PROP_RENAMES ? PROP_RENAMES[name] : name
    if (renamed === null) continue
    if (!native.props.includes(renamed) && !native.props.includes(name)) {
      gaps.push({ kind: "prop", name })
    }
  }
  for (const [part, names] of Object.entries(web.partProps ?? {})) {
    const target = native.partProps?.[part]
    if (!target) continue
    for (const name of names) {
      const renamed = name in PROP_RENAMES ? PROP_RENAMES[name] : name
      if (renamed === null || target.includes(name) || target.includes(renamed))
        continue
      if (native.props.includes(name) || native.props.includes(renamed)) {
        gaps.push({ kind: "prop", name: `${part}.${name}` })
      }
    }
  }
  for (const name of missing(web.slots, native.slots)) {
    gaps.push({ kind: "slot", name })
  }
  for (const name of missing(web.placeholders, native.placeholders)) {
    gaps.push({ kind: "placeholder", name })
  }
  return gaps
}

/** Variant values a demo never mentions. */
export function findMissingDemoValues(
  shape: ComponentShape,
  demoSource: string
): ParityGap[] {
  const gaps: ParityGap[] = []
  for (const [axis, values] of Object.entries(shape.variants)) {
    for (const value of values) {
      if (value === "default") continue
      // A boolean variant is shown by its bare prop or `={true}`.
      const isShown =
        value === "true"
          ? new RegExp(`\\s${axis}(?:=\\{true\\})?(?=[\\s/>])`).test(demoSource)
          : demoSource.includes(`"${value}"`)
      if (!isShown) {
        gaps.push({ kind: "demo", name: `${axis}.${value}` })
      }
    }
  }
  return gaps
}

const IMPLICIT_PACKAGES = new Set(["react", "react-native"])

/** Module specifiers a source imports, as written. Imports inside a string,
 * such as a block's sample code, aren't its own. */
export function readImports(source: string) {
  const { importedFiles } = ts.preProcessFile(source, true, true)
  return [...new Set(importedFiles.map(({ fileName }) => fileName))]
}

function toPackageName(specifier: string) {
  const parts = specifier.split("/")
  return specifier.startsWith("@") ? parts.slice(0, 2).join("/") : parts[0]
}

function stripVersion(dependency: string) {
  return dependency.replace(/(?!^)@[^/]*$/, "")
}

export type NativeItem = {
  name: string
  dependencies?: string[]
  registryDependencies?: string[]
  files?: { path: string }[]
}

/**
 * The native item a web component is checked against: the item of the same
 * name, or the item that ships it as one of its files (Event Calendar's chip
 * and agenda are parts of the event-calendar item on both platforms).
 */
export function findNativeOwner(name: string, items: Map<string, NativeItem>) {
  const own = items.get(name)
  if (own) return own
  const file = `ui/${name}.tsx`
  return [...items.values()].find((item) =>
    item.files?.some((candidate) => candidate.path === file)
  )
}

/** Everything an item brings when installed: its own and its dependencies'. */
export function getItemClosure(
  name: string,
  items: Map<string, NativeItem>,
  seen = new Set<string>()
) {
  const packages = new Set<string>()
  const files = new Set<string>()
  if (seen.has(name)) return { packages, files }
  seen.add(name)
  const item = items.get(name)
  if (!item) return { packages, files }
  for (const dependency of item.dependencies ?? []) {
    packages.add(stripVersion(dependency))
  }
  for (const file of item.files ?? []) files.add(file.path)
  for (const dependency of item.registryDependencies ?? []) {
    const nested = getItemClosure(
      dependency.replace(/^@fabricator\//, ""),
      items,
      seen
    )
    nested.packages.forEach((value) => packages.add(value))
    nested.files.forEach((value) => files.add(value))
  }
  return { packages, files }
}

/**
 * Imports an install wouldn't satisfy: a package or registry file the item
 * doesn't bring. `sourceImports` holds specifiers after the build's rewrite.
 */
export function findUnresolvedImports(
  name: string,
  sourceImports: string[],
  items: Map<string, NativeItem>
): ParityGap[] {
  const { packages, files } = getItemClosure(name, items)
  const gaps: ParityGap[] = []
  for (const specifier of sourceImports) {
    if (specifier.startsWith("@/registry/native/")) {
      const stem = specifier.slice("@/registry/native/".length)
      if (![".ts", ".tsx"].some((ext) => files.has(`${stem}${ext}`))) {
        gaps.push({ kind: "import", name: specifier })
      }
      continue
    }
    if (specifier.startsWith("@/") || specifier.startsWith(".")) {
      gaps.push({ kind: "import", name: specifier })
      continue
    }
    const packageName = toPackageName(specifier)
    if (!IMPLICIT_PACKAGES.has(packageName) && !packages.has(packageName)) {
      gaps.push({ kind: "import", name: specifier })
    }
  }
  return gaps
}

export type ParityException = {
  item: string
  kind: ParityGap["kind"] | "look"
  name: string
  reason: string
  date: string
}

export function hasReview(entry: ParityException) {
  const date = new Date(entry.date)
  return (
    Boolean(entry.reason.trim()) &&
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === entry.date
  )
}

/** Gaps left once the reviewed exceptions are applied. */
export function applyExceptions(
  item: string,
  gaps: ParityGap[],
  exceptions: ParityException[]
) {
  return gaps.filter(
    (gap) =>
      !exceptions.some(
        (exception) =>
          exception.item === item &&
          exception.kind === gap.kind &&
          exception.name === gap.name &&
          hasReview(exception)
      )
  )
}

/** Whole-component exceptions never suppress gaps in an implemented item. */
export function getMissingComponentStatus(
  item: string,
  exceptions: ParityException[]
): "missing" | "deferred" {
  const deferred = exceptions.some((exception) => {
    return (
      exception.item === item &&
      exception.kind === "component" &&
      exception.name === item &&
      hasReview(exception)
    )
  })
  return deferred ? "deferred" : "missing"
}
