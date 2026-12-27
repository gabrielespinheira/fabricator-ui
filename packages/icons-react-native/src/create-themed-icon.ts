import { type ReactElement, useId } from "react"

import { useIconDefaults } from "./context.js"
import { toPascalCase } from "./generated/runtime/names.js"
import type { IconData, IconWeight } from "./generated/runtime/types.js"
import { type IconProps, renderIcon } from "./icon.js"

export type ThemedIconProps = IconProps & {
  /** Draws this style whatever the provider says. */
  variant?: IconWeight
}

export type ThemedIconComponent = ((props: ThemedIconProps) => ReactElement) & {
  displayName?: string
  /** The outline as data, to draw it somewhere a view can't go. */
  data?: IconData
}

/**
 * An icon that draws the nearest IconProvider's `variant`: Outline, Fill or
 * Duotone. FabricatorRoot provides the theme's `iconStyle`.
 *
 * `data` is the duotone drawing, whose lines are the outline. An icon that
 * looks the same in every style passes its outline alone.
 */
export function createThemedIcon(
  data: IconData,
  fill?: IconData
): ThemedIconComponent {
  const { secondary: _, ...outline } = data
  const drawings = { outline, fill: fill ?? outline, duotone: data }
  function ThemedIcon({ variant, ...props }: ThemedIconProps) {
    const defaults = useIconDefaults()
    const id = useId()
    return renderIcon(
      drawings[variant ?? defaults.variant ?? "outline"],
      props,
      defaults,
      id
    )
  }
  const Component: ThemedIconComponent = ThemedIcon
  Component.displayName = `${toPascalCase(data.name)}Icon`
  Component.data = outline
  return Component
}
