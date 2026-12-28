import * as React from "react"
import { cn } from "cn"

import { saasIcons } from "@/registry/bases/__base__/blocks/saas-01/components/saas-icons"
import { type SaasVideo } from "@/registry/bases/__base__/blocks/saas-01/lib/saas-video-data"

/** A picture that fills its frame, over the muted fill until it loads. */
export function SaasPicture({
  src,
  className,
  children,
  ...props
}: React.ComponentProps<"span"> & { src?: string }) {
  return (
    <span
      className={cn("relative block overflow-hidden bg-muted", className)}
      {...props}
    >
      {src && (
        <img
          src={src}
          alt=""
          loading="lazy"
          decoding="async"
          className="absolute inset-0 size-full object-cover"
        />
      )}
      {children}
    </span>
  )
}

/** Says a picture plays. White on a scrim, as it sits on any picture. */
export function SaasPlayBadge() {
  return (
    <span className="absolute inset-0 m-auto grid size-(--density-40) place-items-center rounded-full bg-black/50 text-white [&_svg]:size-(--density-icon-20)">
      {saasIcons.play}
    </span>
  )
}

/** A video's picture with its length, for lists. */
export function SaasVideoThumbnail({
  video,
  className,
}: {
  video: SaasVideo
  className?: string
}) {
  return (
    <SaasPicture
      src={video.image}
      aria-hidden
      className={cn(
        "aspect-video w-full rounded-(--radius-control) outline-1 -outline-offset-1 outline-black/10 dark:outline-white/10",
        className
      )}
    >
      <SaasPlayBadge />
      <span className="absolute end-(--density-6) bottom-(--density-6) rounded-(--radius-mark) bg-black/65 px-(--density-4) text-(length:--type-sm-size) leading-(--type-sm-leading) font-medium text-white tabular-nums">
        {video.length}
      </span>
    </SaasPicture>
  )
}
