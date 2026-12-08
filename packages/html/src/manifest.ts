/** The contract between the builder, which writes the manifest, and the runtime, which reads it. */

export type PropKind =
  | "boolean"
  | "number"
  | "string"
  | "enum"
  | "json"
  | "node"
  | "function"

export type PropSpec = {
  kind: PropKind
  /** Allowed values of an `enum` prop. */
  values?: readonly string[]
  required?: boolean
}

export type ComponentSpec = {
  /** The export the tag renders, `DialogTrigger` for `fab-dialog-trigger`. */
  name: string
  /** The registry item that exports it, which is also its chunk. */
  item: string
  /** Props declared by the library or its primitives. DOM attributes pass through unlisted. */
  props: Readonly<Record<string, PropSpec>>
  /** Never given children in any docs example: `<fab-input />` swallows siblings, so they're moved back. */
  isChildless?: boolean
}

export type BlockSpec = {
  /** The block's page export. */
  name: string
}

export type Manifest = {
  version: string
  components: Readonly<Record<string, ComponentSpec>>
  blocks: Readonly<Record<string, BlockSpec>>
}

export function isOpenable(spec: ComponentSpec) {
  return "open" in spec.props && "onOpenChange" in spec.props
}
