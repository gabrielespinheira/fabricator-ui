import * as React from "react"
import { View } from "react-native"

import { useBrowserContext } from "@/registry/bases/__base__/blocks/browser-01/hooks/use-browser"
import { browserIcons } from "@/registry/native/blocks/browser-01/components/browser-icons"
import { Button } from "@/registry/native/ui/button"
import {
  MorphIsland,
  MorphIslandContent,
} from "@/registry/native/ui/morph-island"
import { Text, TextStyle } from "@/registry/native/ui/text"

/** How long a finished one stays to be seen. */
const DONE_FOR = 2600

/** The file on its way: how far it is, that it's here, or that it isn't. */
export function BrowserDownloadIsland() {
  const { dismissDownload, download, startDownload } = useBrowserContext()
  const status = download?.status
  const dismiss = React.useEffectEvent(dismissDownload)
  React.useEffect(() => {
    if (status !== "done") return
    const timer = setTimeout(() => dismiss(), DONE_FOR)
    return () => clearTimeout(timer)
  }, [status])
  // Drawn once there has been one, so its last state can leave.
  const [last, setLast] = React.useState(download)
  if (download && download !== last) setLast(download)
  if (!last) return null
  const percent = Math.round(last.progress * 100)
  return (
    <View className="items-center">
      <MorphIsland value={status ?? "idle"} className="max-w-full">
        <MorphIslandContent value="idle" />
        <MorphIslandContent value="loading" className="w-56">
          {browserIcons.download}
          <Text numberOfLines={1} className="min-w-0 flex-1">
            {last.name}
          </Text>
          <Text weight="medium" tabular>
            {percent}%
          </Text>
        </MorphIslandContent>
        <MorphIslandContent value="done">
          <TextStyle className="text-success-text">
            {browserIcons.done}
          </TextStyle>
          Downloaded
        </MorphIslandContent>
        <MorphIslandContent value="failed" className="w-64">
          <Text className="min-w-0 flex-1">Didn’t download</Text>
          <Button
            size="xs"
            variant="secondary"
            hitSlop={8}
            onPress={() => startDownload(last.address)}
          >
            Retry
          </Button>
          <Button
            size="icon-xs"
            variant="ghost"
            hitSlop={8}
            accessibilityLabel="Dismiss"
            onPress={dismissDownload}
          >
            {browserIcons.close}
          </Button>
        </MorphIslandContent>
      </MorphIsland>
    </View>
  )
}
