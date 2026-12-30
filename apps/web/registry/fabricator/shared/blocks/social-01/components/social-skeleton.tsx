import { Skeleton } from "@/registry/bases/__base__/ui/skeleton"

const POSTS = [
  { lines: ["w-full", "w-3/5"], hasPicture: true },
  { lines: ["w-4/5"], hasPicture: false },
  { lines: ["w-full", "w-11/12", "w-2/5"], hasPicture: true },
]

/** The feed while its posts load. */
export function SocialSkeleton({ isPhone }: { isPhone: boolean }) {
  return (
    <div role="status" aria-busy aria-label="Loading posts">
      {!isPhone && (
        <div className="flex gap-(--density-12) border-b px-(--density-16) pt-(--density-4) pb-(--density-16)">
          <Skeleton className="size-(--density-32) shrink-0 rounded-full" />
          <Skeleton className="h-20 flex-1 rounded-(--radius-surface)" />
        </div>
      )}
      {POSTS.map(({ lines, hasPicture }, index) => (
        <div
          key={index}
          className="flex gap-(--density-12) border-b p-(--density-16)"
        >
          <Skeleton className="size-(--density-32) shrink-0 rounded-full" />
          <div className="flex flex-1 flex-col gap-(--density-8) pt-(--density-4)">
            <Skeleton className="h-(--density-14) w-40" />
            {lines.map((width) => (
              <Skeleton key={width} className={`h-(--density-14) ${width}`} />
            ))}
            {hasPicture && (
              <Skeleton className="mt-(--density-4) aspect-video w-full rounded-(--radius-surface)" />
            )}
          </div>
        </div>
      ))}
    </div>
  )
}
