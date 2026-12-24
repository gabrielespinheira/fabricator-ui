import {
  Component,
  type ComponentType,
  createElement,
  type ErrorInfo,
  Fragment,
  type ReactNode,
  useCallback,
  useSyncExternalStore,
} from "react"

import type { OpenStore } from "../actions/model"
import type { Described } from "../convert/node-to-element"

export type Renderers = {
  getComponent(tag: string): ComponentType<Record<string, unknown>> | undefined
  getBlock(item: string): ComponentType | undefined
  Icon: ComponentType<Record<string, unknown>> | undefined
  store: OpenStore
}

type AnyComponent = ComponentType<Record<string, unknown>>

/** Descriptions to React elements. Pure apart from the lookups it's given. */
export function renderNodes(
  nodes: readonly Described[],
  renderers: Renderers
): ReactNode[] {
  return nodes.map((node, index) => renderNode(node, renderers, index))
}

function renderNode(
  node: Described,
  renderers: Renderers,
  key: number
): ReactNode {
  switch (node.type) {
    case "text":
      return node.text
    case "fragment":
      return createElement(
        Fragment,
        { key },
        ...renderNodes(node.children, renderers)
      )
    case "host":
      return createElement(
        node.tag,
        { ...node.props, key },
        ...renderNodes(node.children, renderers)
      )
    case "icon": {
      const Icon = renderers.Icon
      return Icon ? createElement(Icon, { ...node.props, key }) : null
    }
    case "block": {
      const Block = renderers.getBlock(node.item)
      return Block ? createElement(Block, { key }) : null
    }
    case "error":
      return createElement(ErrorBox, { key, message: node.message })
    case "component": {
      const Rendered = renderers.getComponent(node.tag)
      if (!Rendered)
        return createElement(ErrorBox, {
          key,
          message: `<${node.tag}> didn't load.`,
        })
      const props: Record<string, unknown> = { ...node.props, key }
      for (const [name, slot] of Object.entries(node.slots))
        props[name] = renderNode(slot, renderers, 0)
      const children = renderNodes(node.children, renderers)
      if (children.length > 0)
        props.children = children.length === 1 ? children[0] : children
      if (node.controlId)
        return createElement(Controlled, {
          key,
          id: node.controlId,
          component: Rendered,
          props,
          store: renderers.store,
        })
      return createElement(Rendered, props)
    }
  }
}

/** An openable component that `wf-open`, `wf-close` and `wf-toggle` can reach by id. */
function Controlled({
  id,
  component,
  props,
  store,
}: {
  id: string
  component: AnyComponent
  props: Record<string, unknown>
  store: OpenStore
}) {
  store.register(id, props.defaultOpen === true || props.open === true)
  const subscribe = useCallback(
    (listener: () => void) => store.subscribe(id, listener),
    [id, store]
  )
  const isOpen = useSyncExternalStore(
    subscribe,
    () => store.get(id),
    () => store.get(id)
  )
  const onOpenChange = useCallback(
    (open: boolean) => store.set(id, open),
    [id, store]
  )
  const { defaultOpen: _defaultOpen, ...rest } = props
  return createElement(component, { ...rest, open: isOpen, onOpenChange })
}

const ERROR_STYLE = {
  display: "inline-block",
  padding: "4px 8px",
  border: "1px dashed var(--destructive, #dc2626)",
  borderRadius: "6px",
  color: "var(--destructive, #dc2626)",
  font: "12px/1.4 ui-monospace, SFMono-Regular, Menlo, monospace",
  background:
    "color-mix(in oklab, var(--destructive, #dc2626) 6%, transparent)",
} as const

export function ErrorBox({ message }: { message: string }) {
  return (
    <span role="alert" data-fab-error="" style={ERROR_STYLE}>
      {message}
    </span>
  )
}

type BoundaryProps = { tag: string; children?: ReactNode }

/** One failing component shows its error; the rest of the page renders. */
export class IslandBoundary extends Component<
  BoundaryProps,
  { error?: Error }
> {
  state: { error?: Error } = {}

  static getDerivedStateFromError(error: Error) {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(
      `[fabricator] <${this.props.tag}> failed to render.`,
      error,
      info.componentStack
    )
  }

  render() {
    if (this.state.error)
      return (
        <ErrorBox
          message={`<${this.props.tag}> failed: ${this.state.error.message}`}
        />
      )
    return this.props.children
  }
}
