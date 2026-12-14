"use client"

// Image Generation's part that differs by base: a finished image full screen,
// in the base's own Dialog.
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@/registry/bases/__base__/ui/dialog"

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
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="cn-image-generation-viewer">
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
