"use client"

// Image Generation's part that differs by base: a finished image full screen,
// in the base's own Dialog.
import * as React from "react"

import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@/registry/bases/radix/ui/dialog"

type ImageGenerationViewerProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  src: string
  /** Names the image and the dialog. */
  alt: string
}

function ImageGenerationViewer({
  open,
  onOpenChange,
  src,
  alt,
}: ImageGenerationViewerProps) {
  // Radix returns focus to a DialogTrigger, and the button that opens this
  // isn't one, so the viewer hands focus back to whatever had it.
  const returnTo = React.useRef<HTMLElement | null>(null)
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="cn-image-generation-viewer"
        onOpenAutoFocus={() => {
          returnTo.current =
            document.activeElement instanceof HTMLElement
              ? document.activeElement
              : null
        }}
        onCloseAutoFocus={(event) => {
          if (!returnTo.current) return
          event.preventDefault()
          returnTo.current.focus()
          returnTo.current = null
        }}
      >
        <DialogTitle className="sr-only">{alt}</DialogTitle>
        <img
          src={src}
          alt={alt}
          data-slot="image-generation-viewer"
          className="cn-image-generation-viewer-image"
        />
      </DialogContent>
    </Dialog>
  )
}

export { ImageGenerationViewer }
