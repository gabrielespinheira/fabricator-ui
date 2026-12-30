import * as React from "react"
import { cn } from "cn"

/**
 * Holds the sketch's own buttons on the surface the canvas's toolbar has, so
 * what's drawn under them can't be read through them.
 */
export function SketchBar({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "flex min-w-0 rounded-(--radius-surface) bg-surface-3 p-(--density-4) shadow-surface-3",
        className
      )}
      {...props}
    />
  )
}
