import {
  createElement,
  type ReactElement,
  type ReactNode,
  type SVGProps,
} from "react"

import {
  hasA11yProp,
  ICON_SIZE,
  mergeClasses,
} from "./generated/runtime/attributes.js"
import { toPascalCase } from "./generated/runtime/names.js"
import type { EmojiData, EmojiElement } from "./generated/runtime/types.js"

export type EmojiProps = SVGProps<SVGSVGElement> & {
  /** Width and height. Defaults to 24. */
  size?: number | string
}

export type EmojiComponent = ((props: EmojiProps) => ReactElement) & {
  displayName?: string
}

/** The frame every emoji is drawn in. Without a label of its own, it reads as `label`. */
export function renderEmoji(
  { size, width, height, className, children, ...rest }: EmojiProps,
  { label, name, shapes }: { label: string; name?: string; shapes?: ReactNode }
) {
  const isLabelled = Boolean(children) || hasA11yProp(rest)
  return createElement(
    "svg",
    {
      xmlns: "http://www.w3.org/2000/svg",
      width: width ?? size ?? ICON_SIZE,
      height: height ?? size ?? ICON_SIZE,
      viewBox: "0 0 24 24",
      fill: "none",
      strokeLinecap: "round",
      strokeLinejoin: "round",
      className: mergeClasses(
        "fab-emoji",
        name && `fab-emoji-${name}`,
        className
      ),
      ...(!isLabelled && { role: "img", "aria-label": label }),
      ...rest,
    },
    shapes,
    children
  )
}

function renderNode(node: EmojiElement[]): ReactElement[] {
  return node.map(([tag, attributes, children], key) =>
    createElement(tag, { ...attributes, key }, children && renderNode(children))
  )
}

/** Turns emoji data into a component, the way every emoji is built. */
export function createEmoji(data: EmojiData): EmojiComponent {
  const Component = (props: EmojiProps) =>
    renderEmoji(props, {
      label: data.title,
      name: data.name,
      shapes: renderNode(data.node),
    })
  Component.displayName = `${toPascalCase(data.name)}Emoji`
  return Component
}
