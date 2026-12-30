import * as React from "react"
import { cn } from "cn"
import { Pressable, View } from "react-native"

import { useVideoContext } from "@/registry/bases/__base__/blocks/video-01/hooks/use-video"
import {
  formatAgo,
  formatViews,
  type VideoItem,
} from "@/registry/bases/__base__/blocks/video-01/lib/video-model"
import { formatVideoTime } from "@/registry/bases/__base__/lib/video-player-model"
import {
  VideoChannelAvatar,
  VideoImage,
  VideoMenu,
  VideoShade,
} from "@/registry/native/blocks/video-01/components/video-controls"
import { Text } from "@/registry/native/ui/text"

/** The poster, how long it runs and how far you got. */
export function VideoPicture({
  video,
  className,
}: {
  video: VideoItem
  className?: string
}) {
  const progress = useVideoContext().getProgress(video)
  return (
    <View
      className={cn(
        "relative aspect-video overflow-hidden rounded-(--radius-surface) bg-muted",
        className
      )}
    >
      <VideoImage src={video.poster} />
      <View className="absolute right-(--density-6) bottom-(--density-6) rounded-(--radius-mark) bg-black/75 px-(--density-6)">
        <Text variant="sm" weight="medium" tabular className="text-white">
          {formatVideoTime(video.seconds)}
        </Text>
      </View>
      {progress > 0 ? (
        <View className="absolute inset-x-0 bottom-0 h-1 bg-white/35">
          <View
            className="h-full bg-primary"
            style={{ width: `${progress * 100}%` }}
          />
        </View>
      ) : null}
    </View>
  )
}

function useLabel(video: VideoItem, note?: string) {
  const { getChannel, getProgress, now } = useVideoContext()
  const progress = Math.round(getProgress(video) * 100)
  return [
    video.title,
    getChannel(video.channelId)?.name,
    formatViews(video.views),
    note ?? formatAgo(video.at, now),
    progress > 0 && `${progress}% watched`,
  ]
    .filter(Boolean)
    .join(", ")
}

/** A video in a grid. */
export function VideoCard({
  video,
  width,
  hasChannel = true,
}: {
  video: VideoItem
  width: number
  /** Off on the channel's own page. */
  hasChannel?: boolean
}) {
  const { getChannel, now, open, watch } = useVideoContext()
  const channel = getChannel(video.channelId)
  const label = useLabel(video)
  return (
    <View style={{ width }} className="gap-(--density-12)">
      <Pressable
        accessible={false}
        onPress={() => watch(video)}
        className="active:opacity-80"
      >
        <VideoPicture video={video} />
      </Pressable>
      <View className="flex-row items-start gap-(--density-12)">
        {hasChannel && channel ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Go to ${channel.name}`}
            hitSlop={6}
            onPress={() => open({ kind: "channel", id: channel.id })}
            className="mt-0.5 active:opacity-60"
          >
            <VideoChannelAvatar channel={channel} />
          </Pressable>
        ) : null}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={label}
          onPress={() => watch(video)}
          className="min-w-0 flex-1 gap-(--density-4) active:opacity-60"
        >
          <Text variant="h4" role="none" numberOfLines={2}>
            {video.title}
          </Text>
          <View>
            {hasChannel ? (
              <Text tone="muted" numberOfLines={1}>
                {channel?.name}
              </Text>
            ) : null}
            <Text tone="muted" numberOfLines={1}>
              {`${formatViews(video.views)} · ${formatAgo(video.at, now)}`}
            </Text>
          </View>
        </Pressable>
        <VideoMenu video={video} />
      </View>
    </View>
  )
}

/** A video in a list: Up next, History and what a search found. */
export function VideoRow({
  video,
  isLarge = false,
  note,
  onRemove,
}: {
  video: VideoItem
  /** With the room of a tablet's page. */
  isLarge?: boolean
  /** In place of when it was posted. */
  note?: string
  onRemove?: React.ComponentProps<typeof VideoMenu>["onRemove"]
}) {
  const { getChannel, now, watch } = useVideoContext()
  const channel = getChannel(video.channelId)
  const label = useLabel(video, note)
  return (
    <View className="flex-row items-start gap-(--density-12)">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={() => watch(video)}
        className="min-w-0 flex-1 flex-row items-start gap-(--density-12) active:opacity-60"
      >
        <VideoPicture
          video={video}
          className={cn(
            "shrink-0 rounded-(--radius-control)",
            isLarge ? "w-60" : "w-36"
          )}
        />
        <View
          className={cn(
            "min-w-0 flex-1 gap-(--density-4)",
            isLarge && "py-(--density-4)"
          )}
        >
          <Text
            variant={isLarge ? "h4" : "base"}
            role="none"
            weight="medium"
            numberOfLines={2}
          >
            {video.title}
          </Text>
          <View>
            <Text variant="sm" tone="muted" numberOfLines={1}>
              {channel?.name}
            </Text>
            <Text variant="sm" tone="muted" numberOfLines={1}>
              {`${formatViews(video.views)} · ${note ?? formatAgo(video.at, now)}`}
            </Text>
          </View>
        </View>
      </Pressable>
      <VideoMenu video={video} onRemove={onRemove} />
    </View>
  )
}

/** A short in a shelf: its own shape, with the title over it. */
export function VideoShortCard({
  video,
  width,
}: {
  video: VideoItem
  width: number
}) {
  const { watch } = useVideoContext()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${video.title}, ${formatViews(video.views)}`}
      onPress={() => watch(video)}
      style={{ width }}
      className="relative aspect-9/16 overflow-hidden rounded-(--radius-surface) bg-muted active:opacity-80"
    >
      <VideoImage src={video.poster} />
      <VideoShade className="h-1/2" />
      <View className="absolute inset-x-0 bottom-0 p-(--density-12)">
        <Text weight="medium" numberOfLines={2} className="text-white">
          {video.title}
        </Text>
        <Text variant="sm" className="text-white/80">
          {formatViews(video.views)}
        </Text>
      </View>
    </Pressable>
  )
}
