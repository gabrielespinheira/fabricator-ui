import { View } from "react-native"

import { AppShellContent, AppShellHeader } from "@/registry/native/ui/app-shell"
import { Skeleton } from "@/registry/native/ui/skeleton"

/** Home while the boards load. */
export function BoardsSkeleton({ isPhone }: { isPhone: boolean }) {
  return (
    <>
      <AppShellHeader trigger={isPhone ? "never" : "auto"}>
        <Skeleton className="h-(--density-16) w-24" />
      </AppShellHeader>
      <AppShellContent size="lg" aria-busy aria-label="Loading boards">
        <View className="gap-(--density-gap-40)">
          <View className="gap-(--density-24)">
            <Skeleton className="h-(--density-20) w-20" />
            {["w-2/5", "w-1/3", "w-1/2"].map((width) => (
              <Skeleton key={width} className={`h-(--density-24) ${width}`} />
            ))}
          </View>
          <View className="flex-row flex-wrap gap-(--density-gap-24)">
            {Array.from({ length: isPhone ? 2 : 5 }, (_, index) => (
              <Skeleton
                key={index}
                className={`aspect-16/10 rounded-(--radius-card) ${isPhone ? "w-full" : "w-60"}`}
              />
            ))}
          </View>
        </View>
      </AppShellContent>
    </>
  )
}
