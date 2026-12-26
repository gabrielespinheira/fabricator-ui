import { Skeleton } from "@/styles/base-fabricator/ui/skeleton"

export function SkeletonTable() {
  return (
    <div className="flex w-full max-w-sm flex-col gap-(--density-gap-8)">
      {Array.from({ length: 5 }).map((_, index) => (
        <div className="flex gap-(--density-gap-16)" key={index}>
          <Skeleton className="h-4 flex-1" />
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-4 w-20" />
        </div>
      ))}
    </div>
  )
}
