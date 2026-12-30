import { View } from "react-native"

import { AppShellHeader } from "@/registry/native/ui/app-shell"
import { Skeleton } from "@/registry/native/ui/skeleton"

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
export function TeamChatSkeleton({ isPhone }: { isPhone: boolean }) {
  return (
    <View aria-busy aria-label="Loading messages" className="flex-1">
      <AppShellHeader trigger={isPhone ? "never" : "auto"}>
        <Skeleton className="h-(--density-16) w-32" />
      </AppShellHeader>
      <View className="flex-1 justify-end gap-(--density-gap-24) p-(--density-16)">
        {MESSAGES.map((lines, index) => (
          <View key={index} className="flex-row gap-(--density-12)">
            <Skeleton className="size-(--density-32) shrink-0 rounded-full" />
            <View className="flex-1 gap-(--density-8)">
              <Skeleton className="h-(--density-12) w-28" />
              {lines.map((width) => (
                <Skeleton key={width} className={`h-(--density-12) ${width}`} />
              ))}
            </View>
          </View>
        ))}
      </View>
    </View>
  )
}
