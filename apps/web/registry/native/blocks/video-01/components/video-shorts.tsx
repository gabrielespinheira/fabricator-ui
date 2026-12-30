import * as React from "react"
import {
  ClockIcon,
  PlayIcon,
  ShareIcon,
  Volume2Icon,
  VolumeXIcon,
} from "@fabricator-ui/icons-react-native"
import { Pressable, ScrollView, StatusBar, View } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"

import { useVideoContext } from "@/registry/bases/__base__/blocks/video-01/hooks/use-video"
import {
  formatCount,
  getShorts,
  type VideoItem,
} from "@/registry/bases/__base__/blocks/video-01/lib/video-model"
import {
  getMediaUrl,
  LikeIcon,
  useVideoActions,
  VideoChannelAvatar,
  VideoImage,
  VideoShade,
  VideoSubscribeButton,
} from "@/registry/native/blocks/video-01/components/video-controls"
import { Button } from "@/registry/native/ui/button"
import { Text } from "@/registry/native/ui/text"
import {
  VideoPlayer,
  type VideoPlayerActions,
} from "@/registry/native/ui/video-player"

/** What the phone's tabs cover of a short, over the home indicator. */
const TABS = 64

/** One short a screen. The one in view plays, and the next is a swipe away. */
export function VideoShorts({
  startId,
  isPhone,
}: {
  startId: string | undefined
  isPhone: boolean
}) {
  const { videos } = useVideoContext()
  const shorts = getShorts(videos)
  const [index, setIndex] = React.useState(() =>
    Math.max(
      0,
      shorts.findIndex(({ id }) => id === startId)
    )
  )
  const [isMuted, setMuted] = React.useState(false)
  const [frame, setFrame] = React.useState({ width: 0, height: 0 })
  const { height } = frame
  return (
    <View
      className={isPhone ? "flex-1 bg-black" : "flex-1"}
      onLayout={({ nativeEvent: { layout } }) =>
        setFrame({
          width: Math.round(layout.width),
          height: Math.round(layout.height),
        })
      }
    >
      {isPhone ? <StatusBar barStyle="light-content" animated /> : null}
      {height > 0 ? (
        <ScrollView
          pagingEnabled
          showsVerticalScrollIndicator={false}
          contentOffset={{ x: 0, y: index * height }}
          onMomentumScrollEnd={({ nativeEvent }) =>
            setIndex(Math.round(nativeEvent.contentOffset.y / height))
          }
        >
          {shorts.map((video, at) => (
            <View
              key={video.id}
              style={frame}
              accessibilityElementsHidden={at !== index}
              importantForAccessibility={
                at === index ? "auto" : "no-hide-descendants"
              }
            >
              <VideoShort
                video={video}
                isPhone={isPhone}
                frame={frame}
                isActive={at === index}
                isNear={Math.abs(at - index) <= 1}
                isMuted={isMuted}
                onMutedChange={setMuted}
              />
            </View>
          ))}
        </ScrollView>
      ) : null}
    </View>
  )
}

/** The size that fills a frame with a 9:16 picture, cut at its edges. */
function cover({ width, height }: { width: number; height: number }) {
  return {
    width: Math.max(width, (height * 9) / 16),
    height: Math.max(height, (width * 16) / 9),
  }
}

function VideoShort({
  video,
  isPhone,
  frame,
  isActive,
  isNear,
  isMuted,
  onMutedChange,
}: {
  video: VideoItem
  isPhone: boolean
  frame: { width: number; height: number }
  isActive: boolean
  /** Next to the one in view, so it's ready before it's swiped to. */
  isNear: boolean
  isMuted: boolean
  onMutedChange: (isMuted: boolean) => void
}) {
  const { getChannel, open } = useVideoContext()
  const insets = useSafeAreaInsets()
  const channel = getChannel(video.channelId)
  const playerRef = React.useRef<VideoPlayerActions>(null)
  const [isPlaying, setPlaying] = React.useState(false)
  const { isLiked, isSaved, like, likes, save, share } = useVideoActions(video)

  React.useEffect(() => {
    if (isActive) playerRef.current?.play()
    else {
      playerRef.current?.pause()
      playerRef.current?.seek(0)
    }
  }, [isActive])

  // A tablet shows it whole, a phone to its edges.
  const stage = isPhone
    ? frame
    : { width: ((frame.height - 32) * 9) / 16, height: frame.height - 32 }
  const color = isPhone ? "#ffffff" : undefined
  const actions = (
    <View className="items-center gap-(--density-14)">
      <ShortAction
        label={isLiked ? "Unlike" : "Like"}
        caption={formatCount(likes)}
        isPhone={isPhone}
        onPress={like}
      >
        <LikeIcon isLiked={isLiked} color={color} />
      </ShortAction>
      <ShortAction
        label={isSaved ? "Remove from Watch later" : "Save to Watch later"}
        caption={isSaved ? "Saved" : "Save"}
        isPhone={isPhone}
        onPress={save}
      >
        <ClockIcon color={color} />
      </ShortAction>
      <ShortAction
        label="Share"
        caption="Share"
        isPhone={isPhone}
        onPress={() => share()}
      >
        <ShareIcon color={color} />
      </ShortAction>
      <ShortAction
        label={isMuted ? "Unmute" : "Mute"}
        caption="Sound"
        isPhone={isPhone}
        onPress={() => onMutedChange(!isMuted)}
      >
        {isMuted ? (
          <VolumeXIcon color={color} />
        ) : (
          <Volume2Icon color={color} />
        )}
      </ShortAction>
    </View>
  )

  return (
    <View className="flex-1 flex-row items-end justify-center gap-(--density-16)">
      <View
        style={[stage, isPhone ? undefined : { marginVertical: 16 }]}
        className={
          isPhone
            ? "items-center justify-center overflow-hidden"
            : "items-center justify-center overflow-hidden rounded-(--radius-surface)"
        }
      >
        {isNear ? (
          <VideoPlayer
            actionsRef={playerRef}
            src={getMediaUrl(video.src)}
            poster={getMediaUrl(video.poster)}
            controls={false}
            loop
            muted={isMuted}
            accessibilityLabel={video.title}
            onPlayingChange={setPlaying}
            style={cover(stage)}
            className="aspect-auto rounded-none"
          />
        ) : (
          <VideoImage src={video.poster} />
        )}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={isPlaying ? "Pause" : "Play"}
          onPress={() =>
            isPlaying ? playerRef.current?.pause() : playerRef.current?.play()
          }
          className="absolute inset-0 items-center justify-center"
        >
          {isPlaying ? null : (
            <View className="size-16 items-center justify-center rounded-full bg-black/45">
              <PlayIcon size={28} color="#ffffff" fill="#ffffff" />
            </View>
          )}
        </Pressable>
        <VideoShade className="h-2/5" />
        <View
          pointerEvents="box-none"
          className="absolute inset-x-0 bottom-0 flex-row items-end gap-(--density-12) p-(--density-16)"
          style={isPhone ? { paddingBottom: insets.bottom + TABS } : undefined}
        >
          <View
            pointerEvents="box-none"
            className="min-w-0 flex-1 gap-(--density-12)"
          >
            {channel ? (
              <View className="flex-row items-center gap-(--density-8)">
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Go to ${channel.name}`}
                  onPress={() => open({ kind: "channel", id: channel.id })}
                  className="min-w-0 shrink flex-row items-center gap-(--density-8) active:opacity-60"
                >
                  <VideoChannelAvatar channel={channel} />
                  <Text
                    weight="medium"
                    numberOfLines={1}
                    className="min-w-0 shrink text-white"
                  >
                    {channel.name}
                  </Text>
                </Pressable>
                <VideoSubscribeButton channel={channel} isOnPicture />
              </View>
            ) : null}
            <Text variant="h4" className="text-white">
              {video.title}
            </Text>
          </View>
          {isPhone ? actions : null}
        </View>
      </View>
      {isPhone ? null : <View className="pb-(--density-24)">{actions}</View>}
    </View>
  )
}

function ShortAction({
  label,
  caption,
  isPhone,
  children,
  onPress,
}: {
  label: string
  caption: string
  isPhone: boolean
  children: React.ReactNode
  onPress: () => void
}) {
  return (
    <View className="items-center gap-(--density-4)">
      <Button
        variant={isPhone ? "ghost" : "outline"}
        size="icon-lg"
        accessibilityLabel={label}
        onPress={onPress}
        className={isPhone ? "rounded-full bg-black/35" : "rounded-full"}
      >
        {children}
      </Button>
      <Text
        aria-hidden
        variant="sm"
        weight="medium"
        tabular
        className={isPhone ? "text-white" : undefined}
      >
        {caption}
      </Text>
    </View>
  )
}
