import * as React from "react"
import { cn } from "cn"

import { saasIcons } from "@/registry/bases/__base__/blocks/saas-01/components/saas-icons"
import { type SaasVideo } from "@/registry/bases/__base__/blocks/saas-01/lib/saas-video-data"

// Pictures drawn in CSS, so the sample needs no files. Swap them for your
// images' and videos' thumbnails.
const ART: Record<string, string> = {
  dawn: "radial-gradient(circle at 18% 40%, #f7c983, transparent 45%), radial-gradient(circle at 78% 20%, #8fbaf5, transparent 50%), linear-gradient(120deg, #f2a79a, #a99bef)",
  sunset:
    "radial-gradient(circle at 25% 20%, #ffd9a0, transparent 45%), radial-gradient(circle at 80% 70%, #ff5f6d, transparent 55%), linear-gradient(140deg, #7b2ff7, #f107a3)",
  sky: "radial-gradient(circle at 70% 25%, #ffffffb0, transparent 40%), linear-gradient(160deg, #3b6fb5, #6f8fd0 50%, #a77bb8)",
  rings:
    "repeating-radial-gradient(circle at 0 100%, #0f766e 0 9px, #14948a 9px 18px)",
  forest: "linear-gradient(135deg, #0f4c5c, #1f7a55)",
  plum: "linear-gradient(135deg, #5b2a86, #b13a62)",
  amber: "linear-gradient(135deg, #7a3e00, #b56410)",
  ink: "linear-gradient(135deg, #1c1f26, #4b5563)",
}

export function SaasArt({
  name = "ink",
  className,
  ...props
}: React.ComponentProps<"span"> & { name?: string }) {
  return (
    <span
      style={{ backgroundImage: ART[name] ?? ART.ink }}
      className={cn("block bg-cover", className)}
      {...props}
    />
  )
}

/** A video's picture with its title and length, for lists. */
export function SaasVideoThumbnail({
  video,
  className,
}: {
  video: SaasVideo
  className?: string
}) {
  return (
    <SaasArt
      name={video.art}
      aria-hidden
      className={cn(
        "relative grid aspect-video w-full place-items-center overflow-hidden rounded-(--radius-control) text-white outline-1 -outline-offset-1 outline-black/10 dark:outline-white/10 [&_svg]:size-(--density-24)",
        className
      )}
    >
      {saasIcons.play}
      <span className="absolute end-(--density-6) bottom-(--density-6) rounded-(--radius-mark) bg-black/65 px-(--density-4) text-(length:--type-sm-size) leading-(--type-sm-leading) font-medium tabular-nums">
        {video.length}
      </span>
    </SaasArt>
  )
}
