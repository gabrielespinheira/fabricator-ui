import * as React from "react"
import { useWindowDimensions } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"

import { Sheet, SheetContent } from "@/registry/native/ui/sheet"

/** A sheet over the whole screen but the status bar, for a task of its own. */
export function WireframeSheet({
  isOpen,
  onOpenChange,
  className,
  children,
}: {
  isOpen: boolean
  onOpenChange: (isOpen: boolean) => void
  className?: string
  children: React.ReactNode
}) {
  const { height } = useWindowDimensions()
  const insets = useSafeAreaInsets()
  return (
    <Sheet open={isOpen} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        className={className}
        // On a tablet it takes the width too: a browser's frame needs it.
        style={{ height: height - insets.top, maxWidth: "100%" }}
      >
        {children}
      </SheetContent>
    </Sheet>
  )
}
