import type { ComponentProps } from "react"

export function PreviewImage({
  fill,
  alt,
  ...props
}: ComponentProps<"img"> & { fill?: boolean }) {
  return (
    <img
      {...props}
      alt={alt}
      style={
        fill
          ? { position: "absolute", inset: 0, width: "100%", height: "100%" }
          : props.style
      }
    />
  )
}
