"use client"

import * as React from "react"

// Markdown's image, in a file of its own because it needs state and Markdown
// renders in Server Components. Markdown never says how large a picture is,
// so one that hasn't loaded holds the column's width at 16:9, and the text
// under it moves by the difference instead of by the whole picture. A picture
// that fails keeps the box, with its alt text inside.
function MarkdownImage({
  src,
  alt = "",
  onLoad,
  ...props
}: React.ComponentProps<"img">) {
  const imageRef = React.useRef<HTMLImageElement>(null)
  const [loadedSrc, setLoadedSrc] = React.useState<typeof src>()

  // A cached picture, or one that beat hydration, never fires `load`.
  React.useLayoutEffect(() => {
    const image = imageRef.current
    if (image?.complete && image.naturalWidth > 0) setLoadedSrc(src)
  }, [src])

  return (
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
}

export { MarkdownImage }
