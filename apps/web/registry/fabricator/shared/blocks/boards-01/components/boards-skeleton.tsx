import {
  AppShellContent,
  AppShellHeader,
} from "@/registry/bases/__base__/ui/app-shell"
import { AspectRatio } from "@/registry/bases/__base__/ui/aspect-ratio"
import { Skeleton } from "@/registry/bases/__base__/ui/skeleton"

/** Home while the boards load. */
export function BoardsSkeleton({ isPhone }: { isPhone: boolean }) {
  return (
    <>
      <AppShellHeader trigger={isPhone ? "never" : "auto"}>
        <Skeleton className="h-(--density-16) w-24" />
      </AppShellHeader>
      <AppShellContent size="lg" aria-busy>
        <h1 className="sr-only">Loading boards</h1>
        <div className="flex flex-col gap-(--density-gap-40)">
          <div className="flex flex-col gap-(--density-20)">
            <Skeleton className="h-(--density-20) w-20" />
            {["w-2/5", "w-1/3", "w-1/2"].map((width) => (
              <Skeleton key={width} className={`h-(--density-16) ${width}`} />
            ))}
          </div>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,15rem),1fr))] gap-x-(--density-20) gap-y-(--density-gap-24)">
            {Array.from({ length: 5 }, (_, index) => (
              <AspectRatio key={index} ratio={16 / 10}>
                <Skeleton className="size-full rounded-(--radius-card)" />
              </AspectRatio>
            ))}
          </div>
        </div>
      </AppShellContent>
    </>
  )
}
