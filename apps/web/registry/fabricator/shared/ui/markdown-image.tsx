"use client"

import * as React from "react"

const LazyViewer = React.lazy(async () => ({
  default: (await import("@/registry/bases/__base__/ui/markdown-viewer"))
    .MarkdownViewer,
}))

type MarkdownImageProps = React.ComponentProps<"img"> & {
  /** Pressing it opens it large. Off inside a link, which it follows. */
  canOpen?: boolean
}

// Markdown's image, in a file of its own because it needs state and Markdown
// renders in Server Components. Markdown never says how large a picture is,
// so one that hasn't loaded holds the column's width at 16:9, and the text
// under it moves by the difference instead of by the whole picture. A picture
// that fails keeps the box, with its alt text inside.
function MarkdownImage({
  src,
  alt = "",
  canOpen = true,
  onLoad,
  ...props
}: MarkdownImageProps) {
  const imageRef = React.useRef<HTMLImageElement>(null)
  const [loadedSrc, setLoadedSrc] = React.useState<typeof src>()
  const [isOpen, setOpen] = React.useState(false)
  const [hasOpened, setOpened] = React.useState(false)

  // A cached picture, or one that beat hydration, never fires `load`.
  React.useLayoutEffect(() => {
    const image = imageRef.current
    if (image?.complete && image.naturalWidth > 0) setLoadedSrc(src)
  }, [src])

  const image = (
    // eslint-disable-next-line @next/next/no-img-element -- any host, any size
    <img
      {...props}
      ref={imageRef}
      src={src}
      alt={alt}
      data-loading={loadedSrc !== src || undefined}
      onLoad={(event) => {
        setLoadedSrc(src)
        onLoad?.(event)
      }}
    />
  )
  if (!canOpen || !src) return image
  return (
    <>
      <button
        type="button"
        data-slot="markdown-image-open"
        aria-label={alt ? `Open image: ${alt}` : "Open image"}
        className="cn-markdown-image-open"
        onClick={() => {
          setOpened(true)
          setOpen(true)
        }}
      >
        {image}
      </button>
      {hasOpened ? (
        <React.Suspense fallback={null}>
          <LazyViewer
            title={alt || "Image"}
            open={isOpen}
            onOpenChange={setOpen}
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- any host, any size */}
            <img src={src} alt={alt} className="cn-markdown-viewer-image" />
          </LazyViewer>
        </React.Suspense>
      ) : null}
    </>
  )
}

export { MarkdownImage }
