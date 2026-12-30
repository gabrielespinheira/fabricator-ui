import * as React from "react"
import {
  MaximizeIcon,
  PauseIcon,
  PlayIcon,
  XIcon,
} from "@fabricator-ui/icons-react-native"
import { Pressable, View } from "react-native"
import Animated from "react-native-reanimated"

import { useVideoContext } from "@/registry/bases/__base__/blocks/video-01/hooks/use-video"
import {
  getSource,
  useIconSize,
} from "@/registry/native/blocks/video-01/components/video-controls"
import { useVideoArrival } from "@/registry/native/blocks/video-01/components/video-travel"
import { BottomNavAccessory } from "@/registry/native/ui/bottom-nav"
import { Button } from "@/registry/native/ui/button"
import { Text } from "@/registry/native/ui/text"
import { VideoPlayer } from "@/registry/native/ui/video-player"

/** What's playing, in the corner of a tablet. */
export function VideoMiniPlayer() {
  const { video, getChannel, player, expand, close } = useVideoContext()
  const picture = useVideoArrival()
  const size = useIconSize()
  if (!video) return null
  return (
    <View
      accessibilityLabel="Mini player"
      className="absolute right-(--density-16) bottom-(--density-16) w-80 rounded-(--radius-surface) bg-popover shadow-surface-4"
    >
      <Animated.View ref={picture.ref} style={picture.style} className="z-1">
        <VideoPlayer
          {...player}
          {...getSource(video)}
          variant="compact"
          accessibilityLabel={video.title}
          className="rounded-(--radius-surface)"
        />
      </Animated.View>
      <View className="flex-row items-center gap-(--density-4) py-(--density-8) ps-(--density-12) pe-(--density-8)">
        <View className="min-w-0 flex-1">
          <Text weight="medium" numberOfLines={1}>
            {video.title}
          </Text>
          <Text variant="sm" tone="muted" numberOfLines={1}>
            {getChannel(video.channelId)?.name}
          </Text>
        </View>
        <Button
          variant="ghost"
          size={size}
          accessibilityLabel="Back to the video"
          onPress={expand}
        >
          <MaximizeIcon />
        </Button>
        <Button
          variant="ghost"
          size={size}
          accessibilityLabel="Close"
          onPress={close}
        >
          <XIcon />
        </Button>
      </View>
    </View>
  )
}

/** What's playing, over a phone's tabs. A tap opens its page again. */
export function VideoMiniBar() {
  const { video, getChannel, player, isPlaying, togglePlay, expand, close } =
    useVideoContext()
  const picture = useVideoArrival()
  if (!video) return null
  return (
    <BottomNavAccessory
      accessibilityLabel="Mini player"
      // Solid from the start: the picture is still on its way here.
      entering={undefined}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Back to ${video.title}`}
        onPress={expand}
        className="min-w-0 flex-1 flex-row items-center gap-(--density-8)"
      >
        <Animated.View
          ref={picture.ref}
          style={picture.style}
          pointerEvents="none"
          className="w-16"
        >
          <VideoPlayer
            {...player}
            {...getSource(video)}
            controls={false}
            className="rounded-(--radius-control)"
          />
        </Animated.View>
        <View className="min-w-0 flex-1">
          <Text weight="medium" numberOfLines={1}>
            {video.title}
          </Text>
          <Text variant="sm" tone="muted" numberOfLines={1}>
            {getChannel(video.channelId)?.name}
          </Text>
        </View>
      </Pressable>
      <Button
        variant="ghost"
        size="icon"
        accessibilityLabel={isPlaying ? "Pause" : "Play"}
        onPress={togglePlay}
      >
        {isPlaying ? <PauseIcon /> : <PlayIcon />}
      </Button>
      <Button
        variant="ghost"
        size="icon"
        accessibilityLabel="Close"
        onPress={close}
      >
        <XIcon />
      </Button>
    </BottomNavAccessory>
  )
}
VideoMiniBar.bottomNavPart = "accessory" as const
