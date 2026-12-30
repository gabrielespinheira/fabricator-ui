import {
  AppShellContent,
  AppShellHeader,
} from "@/registry/bases/__base__/ui/app-shell"
import { Skeleton } from "@/registry/bases/__base__/ui/skeleton"

// Widths of the lines in each message, so the wait has the room's shape.
const MESSAGES = [
  ["w-3/5"],
  ["w-4/5", "w-2/5"],
  ["w-1/2"],
  ["w-3/4", "w-3/5"],
  ["w-2/5"],
  ["w-2/3"],
]

/** A room while it loads, or a phone's list of rooms. */
export function TeamChatSkeleton({ isList }: { isList: boolean }) {
  return (
    <>
      <AppShellHeader trigger={isList ? "never" : "auto"}>
        <Skeleton className="h-(--density-16) w-32" />
      </AppShellHeader>
      <AppShellContent
        aria-busy
        className="flex flex-col justify-end overflow-hidden"
      >
        <h1 className="sr-only">Loading messages</h1>
        <div className="flex flex-1 flex-col justify-end gap-(--density-gap-24) p-(--density-16)">
          {MESSAGES.map((lines, index) => (
            <div key={index} className="flex gap-(--density-12)">
              <Skeleton className="size-(--density-32) shrink-0 rounded-full" />
              <div className="flex flex-1 flex-col gap-(--density-8)">
                <Skeleton className="h-(--density-12) w-28" />
                {lines.map((width) => (
                  <Skeleton
                    key={width}
                    className={`h-(--density-12) ${width}`}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      </AppShellContent>
    </>
  )
}
