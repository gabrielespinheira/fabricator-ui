import { View } from "react-native"

import { Skeleton } from "@/registry/native/ui/skeleton"

/** Home while the videos load. */
export function VideoSkeleton({ isPhone }: { isPhone: boolean }) {
  return (
    <View
      aria-busy
      aria-label="Loading videos"
      className="gap-(--density-gap-24)"
    >
      <View className="flex-row gap-(--density-8)">
        {["w-12", "w-16", "w-24", "w-16"].map((width, index) => (
          <Skeleton key={index} className={`h-(--density-32) ${width}`} />
        ))}
      </View>
      {Array.from({ length: isPhone ? 3 : 2 }, (_, index) => (
        <View key={index} className="gap-(--density-12)">
          <Skeleton className="aspect-video w-full rounded-(--radius-surface)" />
          <View className="flex-row gap-(--density-12)">
            <Skeleton className="size-(--density-32) rounded-full" />
            <View className="flex-1 gap-(--density-8) pt-(--density-4)">
              <Skeleton className="h-(--density-16) w-4/5" />
              <Skeleton className="h-(--density-14) w-2/5" />
            </View>
          </View>
        </View>
      ))}
    </View>
  )
}
