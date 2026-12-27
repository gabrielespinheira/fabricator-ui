import {
  cloneElement,
  createElement,
  type CSSProperties,
  type ReactElement,
  useId,
} from "react"

import { toPascalCase } from "./generated/runtime/names.js"
import type {
  IconData,
  IconElement,
  IconWeight,
} from "./generated/runtime/types.js"
import { getCutoutMask, resolveUiPaint } from "./generated/runtime/ui-paint.js"
import { type IconProps, renderIcon } from "./icon.js"

export type ThemedIconProps = IconProps & {
  /** Draws this style whatever the theme says. */
  variant?: IconWeight
}

export type ThemedIconComponent = ((props: ThemedIconProps) => ReactElement) & {
  displayName?: string
}

// The theme's `data-icon-style` sets these. With none of them set the icon is
// an outline, so the package needs no stylesheet of its own.
const LINE: CSSProperties = { display: "var(--icon-line, inline)" }
const TONE: CSSProperties = { display: "var(--icon-tone, none)" }
const SOLID: CSSProperties = { display: "var(--icon-solid, none)" }

function toShapes(node: IconElement[]) {
  return node.map(([tag, attributes], index) =>
    createElement(tag, { key: index, ...attributes })
  )
}

/** The fill, drawn inside the outline's viewport at the size it has alone. */
function renderSolid(
  { node, cutout, opticalScale = 1 }: IconData,
  frameScale: number,
  color: string | undefined,
  id: string
) {
  const scale = opticalScale / frameScale
  const maskId = cutout && `fab-solid-${id}`
  const shapes = toShapes(resolveUiPaint(node, color))
  return createElement(
    "g",
    {
      key: "solid",
      fill: color ?? "currentColor",
      stroke: "none",
      style: SOLID,
      ...(scale !== 1 && {
        transform: `translate(12 12) scale(${Number(scale.toFixed(4))}) translate(-12 -12)`,
      }),
    },
    cutout &&
      createElement(
        "mask",
        {
          id: maskId,
          maskUnits: "userSpaceOnUse",
          x: 0,
          y: 0,
          width: 24,
          height: 24,
        },
        toShapes(getCutoutMask(cutout))
      ),
    maskId ? createElement("g", { mask: `url(#${maskId})` }, shapes) : shapes
  )
}

/**
 * An icon that draws the style its theme picks: Outline, Fill or Duotone. All
 * three are in the markup and CSS shows one, so a server-rendered icon is right
 * from the first paint, any element's `data-icon-style` changes the icons
 * inside it, and changing the theme renders nothing again.
 *
 * `data` is the duotone drawing, whose lines are the outline. An icon that
 * looks the same in every style passes its outline alone.
 */
export function createThemedIcon(
  data: IconData,
  fill?: IconData
): ThemedIconComponent {
  const { secondary: _, ...outline } = data
  const Component: ThemedIconComponent = fill
    ? function ThemedIcon({ variant, ...props }: ThemedIconProps) {
        const id = useId()
        if (variant)
          return renderIcon({ outline, fill, duotone: data }[variant], props, {
            maskId: id,
          })
        return renderIcon(data, props, {
          wrapShape: (shape, layer) =>
            layer === "secondary"
              ? cloneElement(shape, {
                  style: { ...shape.props.style, ...TONE },
                })
              : shape,
          wrapArtwork: (artwork) => [
            createElement("g", { key: "line", style: LINE }, artwork),
            renderSolid(fill, data.opticalScale ?? 1, props.color, id),
          ],
        })
      }
    : ({ variant: _variant, ...props }: ThemedIconProps) =>
        renderIcon(data, props)
  Component.displayName = `${toPascalCase(data.name)}Icon`
  return Component
}
