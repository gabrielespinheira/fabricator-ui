import { cn } from "cn"
import { View } from "react-native"

import type { LoaderName } from "@/registry/fabricator/loader"
import { Skeleton } from "@/registry/native/ui/skeleton"

import { useThemeSettings } from "./theme"

// Native Skeleton pulses. Give the demo's placeholders the dotted Blueprint
// outline when selected, keeping the same footprint and motion preferences.
export function DemoPlaceholder({
  className,
  loader,
}: {
  className: string
  loader?: LoaderName
}) {
  const { look } = useThemeSettings()
  return (
    <Skeleton
      className={cn(
        (loader ?? look.loader) === "blueprint" &&
          "border border-dotted border-muted-foreground bg-transparent",
        className
      )}
    />
  )
}

export function LoaderPreview({ loader }: { loader?: LoaderName }) {
  return (
    <View className="flex-row items-center gap-(--density-6)">
      <DemoPlaceholder
        loader={loader}
        className="size-(--density-20) rounded-full"
      />
      <View className="w-(--density-36) gap-(--density-4)">
        <DemoPlaceholder
          loader={loader}
          className="h-(--density-6) w-full rounded-full"
        />
        <DemoPlaceholder
          loader={loader}
          className="h-(--density-6) w-2/3 rounded-full"
        />
      </View>
    </View>
  )
}
