import { createElement, type ReactElement } from "react"
import { G, Svg, type SvgProps } from "react-native-svg"

import { useIconDefaults } from "./context.js"
import { renderShapes } from "./elements.js"
import { ICON_SIZE } from "./generated/runtime/attributes.js"
import { toPascalCase } from "./generated/runtime/names.js"
import type { EmojiData, EmojiElement } from "./generated/runtime/types.js"

export type EmojiProps = SvgProps & {
  /** Width and height. Defaults to the `IconProvider`'s size, or 24. */
  size?: number
}

export type EmojiComponent = ((props: EmojiProps) => ReactElement) & {
  displayName?: string
}

function renderNode(node: EmojiElement[]): ReactElement[] {
  return node.flatMap((element, index) =>
    element[0] === "g"
      ? createElement(
          G,
          { ...element[1], key: `group-${index}` },
          renderNode(element[2])
        )
      : renderShapes([[element[0], element[1]]], {}, `shape-${index}`)
  )
}

/**
 * Renders any emoji data: `<Emoji data={mine} />`. Assistive technology reads
 * its Unicode name, as it does for the character. `aria-hidden` silences it.
 */
export function Emoji({
  data,
  size,
  width,
  height,
  children,
  "aria-hidden": isHidden,
  "aria-label": label,
  ...rest
}: EmojiProps & { data: EmojiData }) {
  const defaults = useIconDefaults()
  const resolvedSize = size ?? defaults.size ?? ICON_SIZE
  return createElement(
    Svg,
    {
      width: width ?? resolvedSize,
      height: height ?? resolvedSize,
      viewBox: "0 0 24 24",
      fill: "none",
      strokeLinecap: "round",
      strokeLinejoin: "round",
      // Svg hands its props to the native view, which reads these names and
      // not React Native's `role` and `aria-*`.
      ...(!isHidden && {
        accessible: true,
        accessibilityRole: "image",
        accessibilityLabel: label ?? data.title,
      }),
      ...rest,
    },
    ...renderNode(data.node),
    children
  )
}

/** Turns emoji data into a component, the way every emoji is built. */
export function createEmoji(data: EmojiData): EmojiComponent {
  const Component = (props: EmojiProps) =>
    createElement(Emoji, { ...props, data })
  Component.displayName = `${toPascalCase(data.name)}Emoji`
  return Component
}
