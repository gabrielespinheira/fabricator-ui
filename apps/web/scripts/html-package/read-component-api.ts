import ts from "@typescript/typescript6"

import type {
  ComponentSpec,
  PropSpec,
} from "../../../../packages/html/src/manifest"

export type ComponentApi = Pick<ComponentSpec, "name" | "props">

/** Props HTML writes another way: `class`, `style`, children, slots of the element itself. */
const SKIPPED_PROPS = new Set(["children", "className", "style", "key", "ref"])

/**
 * Reads the exported components of each module and the props a person can set,
 * typed for the runtime. DOM attributes declared by React's types are left out:
 * they pass through as text, as they would on any HTML element.
 */
export function readComponentApi(program: ts.Program, fileName: string) {
  const checker = program.getTypeChecker()
  const source = program.getSourceFile(fileName)
  if (!source) throw new Error(`${fileName} isn't part of the program`)
  const moduleSymbol = checker.getSymbolAtLocation(source)
  if (!moduleSymbol) return []

  const components: ComponentApi[] = []
  for (const exported of checker.getExportsOfModule(moduleSymbol)) {
    const name = exported.getName()
    if (!/^[A-Z]/.test(name)) continue
    const symbol =
      exported.flags & ts.SymbolFlags.Alias
        ? checker.getAliasedSymbol(exported)
        : exported
    if (!(symbol.flags & ts.SymbolFlags.Value)) continue
    // A re-export belongs to the module that declares it.
    const declaration = symbol.valueDeclaration ?? symbol.declarations?.[0]
    if (declaration && declaration.getSourceFile() !== source) continue
    const type = checker.getTypeOfSymbolAtLocation(symbol, source)
    const [signature] = type.getCallSignatures()
    if (!signature) continue
    const [parameter] = signature.getParameters()
    const propsType = parameter
      ? checker.getTypeOfSymbolAtLocation(parameter, source)
      : undefined
    if (!returnsJsx(checker, signature)) continue
    components.push({
      name,
      props: propsType ? readProps(checker, propsType, source) : {},
    })
  }
  return components.sort((left, right) => left.name.localeCompare(right.name))
}

function returnsJsx(checker: ts.TypeChecker, signature: ts.Signature) {
  const text = checker.typeToString(
    signature.getReturnType(),
    undefined,
    ts.TypeFormatFlags.NoTruncation
  )
  return /ReactNode|ReactElement|JSX\.Element|Element|ReactPortal/.test(text)
}

function readProps(
  checker: ts.TypeChecker,
  propsType: ts.Type,
  location: ts.Node
) {
  const props: Record<string, PropSpec> = {}
  for (const property of checker.getPropertiesOfType(propsType)) {
    const name = property.getName()
    if (SKIPPED_PROPS.has(name)) continue
    const declarations = property.getDeclarations() ?? []
    if (
      declarations.length > 0 &&
      declarations.every((declaration) =>
        /[\\/]@types[\\/]react[\\/]/.test(declaration.getSourceFile().fileName)
      )
    )
      continue
    const type = checker.getNonNullableType(
      checker.getTypeOfSymbolAtLocation(property, location)
    )
    const spec = readPropType(checker, name, type)
    if (!(property.flags & ts.SymbolFlags.Optional)) spec.required = true
    props[name] = spec
  }
  return props
}

const REACT_NODE_NAMES = new Set(["ReactNode", "ReactElement", "ReactPortal"])

function isReactNode(type: ts.Type) {
  const name = type.aliasSymbol?.name ?? type.getSymbol()?.name
  if (name && REACT_NODE_NAMES.has(name)) return true
  const declaration = type.getSymbol()?.declarations?.[0]
  return (
    name === "Element" &&
    declaration !== undefined &&
    /[\\/]@types[\\/]react[\\/]/.test(declaration.getSourceFile().fileName)
  )
}

const GENERIC_FLAGS =
  ts.TypeFlags.Any |
  ts.TypeFlags.Unknown |
  ts.TypeFlags.TypeParameter |
  ts.TypeFlags.Conditional |
  ts.TypeFlags.IndexedAccess |
  ts.TypeFlags.Index

/** A value typed by a type parameter (`Value`, `Multiple extends true ? Value[] : Value`). */
function isGeneric(type: ts.Type): boolean {
  if (type.flags & GENERIC_FLAGS) return true
  if (type.isIntersection()) return type.types.some(isGeneric)
  return false
}

export function readPropType(
  checker: ts.TypeChecker,
  name: string,
  type: ts.Type
): PropSpec {
  if (/^on[A-Z]/.test(name)) return { kind: "function" }
  const members = (type.isUnion() ? type.types : [type]).filter(
    (member) => !(member.flags & (ts.TypeFlags.Undefined | ts.TypeFlags.Null))
  )
  if (members.some(isReactNode)) return { kind: "node" }
  const isFunction = (member: ts.Type) => member.getCallSignatures().length > 0
  const values = members.filter((member) => !isFunction(member))
  if (values.length === 0) return { kind: "function" }
  // Generic values (`Value`, `any`) are whatever the page writes: text.
  if (values.some(isGeneric)) return { kind: "string" }

  if (values.every((member) => member.flags & ts.TypeFlags.BooleanLike))
    return { kind: "boolean" }
  if (values.some((member) => member.flags & ts.TypeFlags.String))
    return { kind: "string" }
  if (values.every((member) => member.flags & ts.TypeFlags.StringLiteral)) {
    return {
      kind: "enum",
      values: values
        .map((member) => (member as ts.StringLiteralType).value)
        .sort(),
    }
  }
  if (values.every((member) => member.flags & ts.TypeFlags.NumberLike))
    return { kind: "number" }
  if (
    values.every(
      (member) =>
        member.flags & (ts.TypeFlags.StringLiteral | ts.TypeFlags.NumberLike)
    )
  )
    return { kind: "string" }
  if (
    values.every(
      (member) =>
        member.flags & (ts.TypeFlags.StringLiteral | ts.TypeFlags.BooleanLike)
    )
  ) {
    return {
      kind: "enum",
      values: values
        .map((member) =>
          member.flags & ts.TypeFlags.StringLiteral
            ? (member as ts.StringLiteralType).value
            : checker.typeToString(member)
        )
        .filter((value, index, all) => all.indexOf(value) === index)
        .sort(),
    }
  }
  return { kind: "json" }
}
