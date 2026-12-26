import * as React from "react"
import { getAutoStrokeWidth } from "@fabricator-ui/icons"
import { cn } from "cn"

import { type Tone, tones } from "@/registry/bases/__base__/lib/composite-tone"

export type Glyph = React.ComponentType<React.ComponentPropsWithoutRef<"svg">>

const sizes = {
  xs: "size-(--density-icon-12)",
  sm: "size-(--density-icon-14)",
  md: "size-(--density-icon-16)",
  lg: "size-(--density-icon-18)",
}

export type IconProps = Omit<
  React.ComponentPropsWithoutRef<"svg">,
  "children"
> & {
  icon: Glyph
  /** Pixels, or a density step that follows the app's density. */
  size?: number | keyof typeof sizes
  tone?: Tone
  /** Names the icon for assistive technology. Without it, the icon is decoration. */
  label?: string
}

/**
 * Any SVG component at a readable stroke: thinner as it grows. Not a client
 * component, because a Server Component can't pass one its icon.
 */
export function Icon({
  icon: Glyph,
  strokeWidth,
  size,
  tone,
  label,
  "aria-label": ariaLabel = label,
  className,
  style,
  ...props
}: IconProps) {
  const pixels = typeof size === "number" ? size : undefined
  const weight = strokeWidth ?? getAutoStrokeWidth(1.75, pixels || 16)
  const isNamed = Boolean(ariaLabel || props["aria-labelledby"])
  return (
    <Glyph
      data-slot="composite-icon"
      strokeWidth={weight}
      width={pixels ?? 16}
      height={pixels ?? 16}
      role={isNamed ? "img" : undefined}
      aria-hidden={isNamed ? undefined : true}
      {...props}
      aria-label={ariaLabel}
      className={cn(
        // Long words beside it would squeeze it to a sliver.
        "shrink-0",
        typeof size === "string" && sizes[size],
        tone && tones[tone],
        className
      )}
      style={{
        // A control may size an implicit icon and supply its density stroke.
        ...(pixels === undefined
          ? strokeWidth !== undefined && { strokeWidth }
          : { width: pixels, height: pixels, strokeWidth: weight }),
        ...style,
      }}
    />
  )
}
