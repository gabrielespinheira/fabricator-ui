import { Skeleton } from "@/styles/base-fabricator/ui/skeleton"

export function SkeletonAvatar() {
  return (
    <div className="flex w-fit items-center gap-(--density-gap-16)">
      <Skeleton className="size-10 shrink-0 rounded-full" />
      <div className="grid gap-(--density-gap-8)">
        <Skeleton className="h-4 w-[150px]" />
        <Skeleton className="h-4 w-[100px]" />
      </div>
    </div>
  )
}
