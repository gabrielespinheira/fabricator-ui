"use client"

import { cn } from "cn"
import * as ResizablePrimitive from "react-resizable-panels"

// The library hit-tests a band around each handle, so the line stays 1px in
// the layout while the target is wider: a fine pointer gets 12px, a finger 32px.
const RESIZE_TARGET_MINIMUM_SIZE = { coarse: 32, fine: 12 }

function ResizablePanelGroup({
  className,
  resizeTargetMinimumSize = RESIZE_TARGET_MINIMUM_SIZE,
  style,
  ...props
}: ResizablePrimitive.GroupProps) {
  return (
    <ResizablePrimitive.Group
      data-slot="resizable-panel-group"
      resizeTargetMinimumSize={resizeTargetMinimumSize}
      className={cn(
        "cn-resizable-panel-group flex h-full w-full aria-[orientation=vertical]:flex-col",
        className
      )}
      // The library writes 100% for both inline, which would beat a height or
      // width in `className`. The classes above hold that default instead.
      style={{ height: undefined, width: undefined, ...style }}
      {...props}
    />
  )
}

function ResizablePanel({ ...props }: ResizablePrimitive.PanelProps) {
  return <ResizablePrimitive.Panel data-slot="resizable-panel" {...props} />
}

function ResizableHandle({
  withHandle,
  variant = "line",
  className,
  ...props
}: ResizablePrimitive.SeparatorProps & {
  withHandle?: boolean
  /** `gutter` leaves a gap between panels that hold cards, with no line until it is used. */
  variant?: "line" | "gutter"
}) {
  return (
    <ResizablePrimitive.Separator
      data-slot="resizable-handle"
      data-variant={variant}
      className={cn(
        "cn-resizable-handle group/resizable-handle relative flex shrink-0 items-center justify-center outline-none after:pointer-events-none after:absolute",
        className
      )}
      {...props}
    >
      {withHandle && (
        <div
          data-slot="resizable-handle-icon"
          className="cn-resizable-handle-icon pointer-events-none relative z-10 shrink-0"
        />
      )}
    </ResizablePrimitive.Separator>
  )
}

export { ResizableHandle, ResizablePanel, ResizablePanelGroup }
