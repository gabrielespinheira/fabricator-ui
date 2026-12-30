import { AspectRatio } from "@/registry/bases/__base__/ui/aspect-ratio"
import { Skeleton } from "@/registry/bases/__base__/ui/skeleton"

/** Home while the videos load. */
export function VideoSkeleton() {
  return (
    <div
      aria-busy
      aria-label="Loading videos"
      role="status"
      className="@container"
    >
      <div className="flex gap-(--density-8)">
        {["w-12", "w-16", "w-24", "w-16"].map((width, index) => (
          <Skeleton key={index} className={`h-(--density-32) ${width}`} />
        ))}
      </div>
      <div className="mt-(--density-gap-24) grid gap-x-(--density-16) gap-y-(--density-gap-32) @min-[34rem]:grid-cols-2 @min-[56rem]:grid-cols-3">
        {Array.from({ length: 6 }, (_, index) => (
          <div key={index} className="flex flex-col gap-(--density-12)">
            <AspectRatio ratio={16 / 9}>
              <Skeleton className="size-full rounded-(--radius-surface)" />
            </AspectRatio>
            <div className="flex gap-(--density-12)">
              <Skeleton className="size-(--density-32) shrink-0 rounded-full" />
              <div className="flex flex-1 flex-col gap-(--density-8) pt-(--density-4)">
                <Skeleton className="h-(--density-16) w-4/5" />
                <Skeleton className="h-(--density-14) w-2/5" />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
