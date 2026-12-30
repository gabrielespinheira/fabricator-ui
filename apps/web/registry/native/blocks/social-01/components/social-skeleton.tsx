import { View } from "react-native"

import { AppShellContent } from "@/registry/native/ui/app-shell"
import { Skeleton } from "@/registry/native/ui/skeleton"

const POSTS = [
  { lines: ["w-full", "w-3/5"], hasPicture: true },
  { lines: ["w-4/5"], hasPicture: false },
  { lines: ["w-full", "w-11/12", "w-2/5"], hasPicture: true },
]

/** The feed while its posts load. */
export function SocialSkeleton({ isPhone }: { isPhone: boolean }) {
  return (
    <AppShellContent scrollEnabled={false}>
      <View
        aria-busy
        accessibilityLabel="Loading posts"
        className="w-full max-w-160 self-center"
      >
        {isPhone ? null : (
          <View className="flex-row gap-(--density-12) border-b border-border px-(--density-16) pt-(--density-4) pb-(--density-16)">
            <Skeleton className="size-(--density-32) rounded-full" />
            <Skeleton className="h-20 flex-1 rounded-(--radius-surface)" />
          </View>
        )}
        {POSTS.map(({ lines, hasPicture }, index) => (
          <View
            key={index}
            className="flex-row gap-(--density-12) border-b border-border p-(--density-16)"
          >
            <Skeleton className="size-(--density-32) rounded-full" />
            <View className="flex-1 gap-(--density-8) pt-(--density-4)">
              <Skeleton className="h-(--density-14) w-40" />
              {lines.map((width) => (
                <Skeleton key={width} className={`h-(--density-14) ${width}`} />
              ))}
              {hasPicture ? (
                <Skeleton className="mt-(--density-4) aspect-video w-full rounded-(--radius-surface)" />
              ) : null}
            </View>
          </View>
        ))}
      </View>
    </AppShellContent>
  )
}
