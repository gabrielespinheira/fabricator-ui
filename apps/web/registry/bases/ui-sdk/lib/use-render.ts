// The render prop for parts with no primitive behind them (Card, Badge, Sidebar
// rows), in Base UI's shape so shared components read the same on each base:
// `useRender({ defaultTagName, props, render, state })`, with each truthy
// state value written as a data attribute.
import type * as React from "react"
import {
  mergeProps as mergeAllProps,
  renderElement,
} from "@ui-sdk/react/primitive"

type State = Record<string, string | number | boolean | null | undefined>

type HTMLProps = React.HTMLAttributes<HTMLElement> & {
  ref?: React.Ref<HTMLElement>
}

type ComponentRenderFn<Props, RenderState> = (
  props: Props,
  state: RenderState
) => React.ReactElement

function getStateAttributes(state: State) {
  const attributes: Record<string, string> = {}
  for (const [key, value] of Object.entries(state)) {
    if (value === true) attributes[`data-${key.toLowerCase()}`] = ""
    else if (value) attributes[`data-${key.toLowerCase()}`] = String(value)
  }
  return attributes
}

function useRender<RenderState extends State>({
  defaultTagName = "div",
  props = {},
  render,
  state,
}: {
  defaultTagName?: keyof React.JSX.IntrinsicElements
  props?: Record<string, unknown>
  render?: useRender.RenderProp<RenderState>
  state?: RenderState
}): React.ReactElement {
  return renderElement(
    defaultTagName,
    mergeAllProps(getStateAttributes(state ?? {}), props),
    render,
    state
  )
}

// Types only: shared code writes `useRender.ComponentProps<"div">`, as it does
// with Base UI.
declare namespace useRender {
  type RenderProp<RenderState = State> =
    | React.ReactElement
    | ComponentRenderFn<HTMLProps, RenderState>
  type ComponentProps<
    ElementType extends React.ElementType,
    RenderState = State,
  > = React.ComponentPropsWithRef<ElementType> & {
    render?: RenderProp<RenderState>
  }
}

function mergeProps<ElementType extends React.ElementType>(
  ...sources: Array<
    React.ComponentPropsWithRef<ElementType> | Record<string, unknown>
  >
): Record<string, unknown> {
  return mergeAllProps(...sources)
}

export { mergeProps, useRender }
