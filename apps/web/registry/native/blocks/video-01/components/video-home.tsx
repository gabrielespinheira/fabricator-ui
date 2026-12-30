import * as React from "react"
import { PlayIcon } from "@fabricator-ui/icons-react-native"
import { ScrollView, View } from "react-native"

import { useVideoContext } from "@/registry/bases/__base__/blocks/video-01/hooks/use-video"
import {
  ALL_TOPICS,
  getFeed,
  getShorts,
  getTopics,
  type VideoItem,
} from "@/registry/bases/__base__/blocks/video-01/lib/video-model"
import {
  VideoCard,
  VideoShortCard,
} from "@/registry/native/blocks/video-01/components/video-card"
import {
  reaches,
  useContentWidth,
} from "@/registry/native/hooks/use-content-width"
import { useAppShell } from "@/registry/native/ui/app-shell"
import { Button } from "@/registry/native/ui/button"
import { Text } from "@/registry/native/ui/text"
import { ToggleGroup, ToggleGroupItem } from "@/registry/native/ui/toggle-group"

const GAP = 16
const SHORT_WIDTH = { min: 160, max: 280 }

/** A row that scrolls sideways to the page's edges. */
export function VideoStrip({
  children,
  ...props
}: React.ComponentProps<typeof ScrollView>) {
  const { size } = useAppShell()
  const isPhone = size === "phone"
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      className={isPhone ? "-mx-(--density-16)" : "-mx-(--density-24)"}
      contentContainerClassName={
        isPhone ? "px-(--density-16)" : "px-(--density-24)"
      }
      {...props}
    >
      {children}
    </ScrollView>
  )
}

/** Videos in as many columns as fit, up to three. */
export function VideoGrid({
  videos,
  hasChannel,
}: {
  videos: readonly VideoItem[]
  hasChannel?: boolean
}) {
  const { width, onLayout } = useContentWidth()
  const columns = reaches(width, "4xl") ? 3 : reaches(width, "lg") ? 2 : 1
  return (
    <View
      onLayout={onLayout}
      className="flex-row flex-wrap gap-y-(--density-gap-32)"
      style={{ columnGap: GAP }}
    >
      {width > 0
        ? videos.map((video) => (
            <VideoCard
              key={video.id}
              video={video}
              width={Math.floor((width - GAP * (columns - 1)) / columns)}
              hasChannel={hasChannel}
            />
          ))
        : null}
    </View>
  )
}

export function VideoShelf({ videos }: { videos: readonly VideoItem[] }) {
  const { width, onLayout } = useContentWidth()
  const fit = (width - GAP * (videos.length - 1)) / videos.length
  return (
    <View onLayout={onLayout}>
      <VideoStrip accessibilityLabel="Shorts">
        <View className="flex-row" style={{ gap: GAP }}>
          {width > 0
            ? videos.map((video) => (
                <VideoShortCard
                  key={video.id}
                  video={video}
                  width={Math.round(
                    Math.min(SHORT_WIDTH.max, Math.max(SHORT_WIDTH.min, fit))
                  )}
                />
              ))
            : null}
        </View>
      </VideoStrip>
    </View>
  )
}

/** What's new for you: a topic at a time, with the shorts part way down. */
export function VideoHome({ isPhone }: { isPhone: boolean }) {
  const { videos, show } = useVideoContext()
  const [topic, setTopic] = React.useState(ALL_TOPICS)
  const feed = getFeed(videos, topic)
  const shorts = topic === ALL_TOPICS ? getShorts(videos) : []
  // Full rows whether they hold one, two or three.
  const first = isPhone ? 2 : 6
  return (
    <View className="gap-(--density-gap-24)">
      <VideoStrip>
        <ToggleGroup
          accessibilityLabel="Topics"
          size="sm"
          value={[topic]}
          onValueChange={([next]) => {
            if (next) setTopic(next)
          }}
        >
          {getTopics(videos).map((entry) => (
            <ToggleGroupItem key={entry} value={entry}>
              {entry}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </VideoStrip>
      <View className="gap-(--density-gap-40)">
        <VideoGrid videos={shorts.length > 0 ? feed.slice(0, first) : feed} />
        {shorts.length > 0 ? (
          <>
            <View className="gap-(--density-12)">
              <View className="flex-row items-center justify-between">
                <Text variant="h4">Shorts</Text>
                <Button
                  variant="ghost"
                  size="sm"
                  className="relative start-(--density-8)"
                  onPress={() => show({ kind: "shorts" })}
                >
                  <PlayIcon />
                  Play all
                </Button>
              </View>
              <VideoShelf videos={shorts} />
            </View>
            <VideoGrid videos={feed.slice(first)} />
          </>
        ) : null}
      </View>
    </View>
  )
}
