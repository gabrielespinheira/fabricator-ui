import * as React from "react"
import {
  ChevronDownIcon,
  ClockIcon,
  ShareIcon,
} from "@fabricator-ui/icons-react-native"
import { cn } from "cn"
import { Linking, Pressable, StatusBar, View } from "react-native"
import { Gesture, GestureDetector } from "react-native-gesture-handler"
import {
  KeyboardAwareScrollView,
  type KeyboardAwareScrollViewRef,
} from "react-native-keyboard-controller"
import Animated, {
  FadeIn,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated"
import { useSafeAreaInsets } from "react-native-safe-area-context"

import { useVideoContext } from "@/registry/bases/__base__/blocks/video-01/hooks/use-video"
import {
  formatAgo,
  formatCount,
  formatViews,
  MINIMIZE_DISTANCE,
  shouldMinimize,
  type VideoItem,
} from "@/registry/bases/__base__/blocks/video-01/lib/video-model"
import {
  formatVideoTime,
  getVideoChapterIndex,
} from "@/registry/bases/__base__/lib/video-player-model"
import { VideoRow } from "@/registry/native/blocks/video-01/components/video-card"
import { VideoComments } from "@/registry/native/blocks/video-01/components/video-comments"
import {
  getSource,
  LikeIcon,
  useVideoActions,
} from "@/registry/native/blocks/video-01/components/video-controls"
import { VideoChannelRow } from "@/registry/native/blocks/video-01/components/video-lists"
import { useVideoArrival } from "@/registry/native/blocks/video-01/components/video-travel"
import { useContentWidth } from "@/registry/native/hooks/use-content-width"
import { useMotion } from "@/registry/native/lib/motion"
import { Button } from "@/registry/native/ui/button"
import { Switch } from "@/registry/native/ui/switch"
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/registry/native/ui/tabs"
import { Text } from "@/registry/native/ui/text"
import { VideoPlayer } from "@/registry/native/ui/video-player"

/** Up next has a column of its own from this width, in points. */
const WIDE = 920

/** How much of its size the picture gives up at the end of a pull. */
const SHRINK = 0.3

/**
 * A video on its page. The list it came from stays under it, so making the
 * video small, or pulling it down on a phone, uncovers it where it was.
 */
export function VideoWatch({
  video,
  isPhone,
}: {
  video: VideoItem
  isPhone: boolean
}) {
  const { getChannel, minimize, playFrom, player } = useVideoContext()
  const channel = getChannel(video.channelId)
  const insets = useSafeAreaInsets()
  const { width, onLayout } = useContentWidth()
  const isWide = width >= WIDE
  const scrollRef = React.useRef<KeyboardAwareScrollViewRef>(null)
  const [chapterIndex, setChapterIndex] = React.useState(0)

  const pull = useSharedValue(0)
  const motion = useMotion("move")
  const { ref, style } = useVideoArrival(() => {
    const distance = pull.get()
    const small = Math.min(1, distance / MINIMIZE_DISTANCE)
    return { distance, scale: 1 - small * SHRINK }
  })
  const entering = motion.isOff ? undefined : FadeIn.duration(motion.enterMs)
  function release(distance: number, speed: number) {
    if (shouldMinimize(distance, speed)) minimize()
    else
      pull.set(
        withTiming(0, { duration: motion.enterMs, easing: motion.moveEasing })
      )
  }
  const drag = Gesture.Pan()
    .enabled(isPhone)
    // Down only, so the seek bar keeps its sideways drag.
    .activeOffsetY(10)
    .failOffsetX([-14, 14])
    .failOffsetY(-10)
    .onUpdate((event) => {
      pull.set(Math.max(0, event.translationY))
    })
    .onEnd((event) => {
      runOnJS(release)(Math.max(0, event.translationY), event.velocityY)
    })
  const pulled = useAnimatedStyle(() => ({
    transform: [
      { translateY: pull.value },
      {
        scale: interpolate(
          pull.value,
          [0, MINIMIZE_DISTANCE],
          [1, 1 - SHRINK],
          "clamp"
        ),
      },
    ],
  }))
  const content = useAnimatedStyle(() => ({
    opacity: interpolate(
      pull.value,
      [0, MINIMIZE_DISTANCE * 0.6],
      [1, 0],
      "clamp"
    ),
    transform: [{ translateY: pull.value }],
  }))
  const ground = useAnimatedStyle(() => ({
    opacity: interpolate(pull.value, [0, MINIMIZE_DISTANCE], [1, 0], "clamp"),
  }))

  /** Plays from a moment, with the picture in view. */
  function seek(seconds: number) {
    playFrom(seconds)
    if (!isPhone) scrollRef.current?.scrollTo({ y: 0, animated: true })
  }

  const stage = (
    <GestureDetector gesture={drag}>
      <Animated.View ref={ref} style={style} className="z-10">
        <Animated.View style={pulled}>
          <VideoPlayer
            {...player}
            {...getSource(video)}
            chapters={video.chapters}
            accessibilityLabel={video.title}
            className={cn(isPhone && "rounded-none")}
            onTimeChange={(seconds) => {
              player.onTimeChange(seconds)
              setChapterIndex(
                getVideoChapterIndex(video.chapters ?? [], seconds)
              )
            }}
          />
          {isPhone ? (
            <Button
              variant="ghost"
              size="icon-sm"
              accessibilityLabel="Make the video small"
              className="absolute top-(--density-8) left-(--density-8) rounded-full bg-black/45"
              onPress={minimize}
            >
              <ChevronDownIcon color="#ffffff" />
            </Button>
          ) : null}
        </Animated.View>
      </Animated.View>
    </GestureDetector>
  )

  const comments = <VideoComments key={video.id} video={video} onSeek={seek} />

  return (
    <View
      accessibilityViewIsModal={isPhone}
      onLayout={onLayout}
      // Over a phone's tabs, so they're already there when it leaves.
      className="absolute inset-0 z-30"
    >
      <Animated.View
        pointerEvents="none"
        style={ground}
        className="absolute inset-0"
      >
        <Animated.View
          entering={entering}
          className="bg-app-shell-main absolute inset-0"
        >
          {isPhone ? (
            <View style={{ height: insets.top }} className="bg-black" />
          ) : null}
        </Animated.View>
      </Animated.View>
      {isPhone ? (
        <>
          <StatusBar barStyle="light-content" animated />
          <View style={{ height: insets.top }} />
        </>
      ) : null}
      {isPhone ? stage : null}
      <Animated.View style={content} className="flex-1">
        <KeyboardAwareScrollView
          ref={scrollRef}
          keyboardShouldPersistTaps="handled"
          bottomOffset={24}
          contentContainerStyle={{ paddingBottom: insets.bottom + 16 }}
        >
          <Animated.View
            entering={isPhone ? entering : undefined}
            className={cn(
              isWide
                ? "flex-row gap-(--density-gap-24) p-(--density-24) pt-(--density-8)"
                : "p-(--density-16)"
            )}
          >
            <View
              className={cn(
                "min-w-0 gap-(--density-20)",
                isWide ? "flex-1" : "self-stretch"
              )}
            >
              {isPhone ? null : stage}
              <View className="gap-(--density-16)">
                <Text variant="h3">{video.title}</Text>
                <View
                  className={cn(
                    "gap-(--density-12)",
                    isWide && "flex-row items-center gap-(--density-24)"
                  )}
                >
                  {channel ? (
                    <View className={isWide ? "min-w-0 flex-1" : undefined}>
                      <VideoChannelRow channel={channel} />
                    </View>
                  ) : null}
                  <VideoActionBar video={video} />
                </View>
                <VideoAbout
                  key={video.id}
                  video={video}
                  chapterIndex={chapterIndex}
                  onSeek={seek}
                />
              </View>
              {isWide ? (
                <View className="mt-(--density-12)">{comments}</View>
              ) : (
                <Tabs defaultValue="next" className="gap-(--density-16)">
                  <TabsList className="w-full">
                    <TabsTrigger value="next" className="flex-1">
                      Up next
                    </TabsTrigger>
                    <TabsTrigger value="comments" className="flex-1">
                      Comments
                    </TabsTrigger>
                  </TabsList>
                  <TabsContent value="next">
                    <VideoUpNext isTab />
                  </TabsContent>
                  <TabsContent value="comments">{comments}</TabsContent>
                </Tabs>
              )}
            </View>
            {isWide ? (
              <View className="w-88">
                <VideoUpNext />
              </View>
            ) : null}
          </Animated.View>
        </KeyboardAwareScrollView>
      </Animated.View>
    </View>
  )
}

function VideoActionBar({ video }: { video: VideoItem }) {
  const { getTime } = useVideoContext()
  const { isLiked, isSaved, like, likes, save, share } = useVideoActions(video)
  return (
    <View className="flex-row flex-wrap gap-(--density-8)">
      <Button
        variant="outline"
        size="sm"
        accessibilityState={{ selected: isLiked }}
        accessibilityLabel={`Like, ${formatCount(likes)}`}
        onPress={like}
      >
        <LikeIcon isLiked={isLiked} />
        {formatCount(likes)}
      </Button>
      <Button
        variant="outline"
        size="sm"
        accessibilityState={{ selected: isSaved }}
        onPress={save}
      >
        <ClockIcon />
        {isSaved ? "Saved" : "Watch later"}
      </Button>
      <Button variant="outline" size="sm" onPress={() => share(getTime())}>
        <ShareIcon />
        Share
      </Button>
    </View>
  )
}

/** The description: its start, then the rest, the chapters and who made it. */
function VideoAbout({
  video,
  chapterIndex,
  onSeek,
}: {
  video: VideoItem
  chapterIndex: number
  onSeek: (seconds: number) => void
}) {
  const { now } = useVideoContext()
  const [isOpen, setOpen] = React.useState(false)
  const { credit } = video
  return (
    <View className="gap-(--density-8) rounded-(--radius-surface) bg-muted/60 p-(--density-14)">
      <Text weight="medium">
        {`${formatViews(video.views)} · ${formatAgo(video.at, now)}`}
      </Text>
      <Text numberOfLines={isOpen ? undefined : 2}>
        {isOpen ? video.description : video.description.split("\n")[0]}
      </Text>
      {isOpen && video.chapters ? (
        <View className="py-(--density-8)">
          {video.chapters.map(({ start, title }, index) => (
            <Pressable
              key={start}
              accessibilityRole="button"
              accessibilityState={{ selected: index === chapterIndex }}
              onPress={() => onSeek(start)}
              className="min-h-(--density-40) flex-row items-center gap-(--density-12) active:opacity-60"
            >
              <Text tabular className="w-(--density-36) text-primary-text">
                {formatVideoTime(start, video.seconds)}
              </Text>
              <Text
                weight={index === chapterIndex ? "medium" : undefined}
                className="min-w-0 flex-1"
              >
                {title}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : null}
      {isOpen && credit ? (
        <Text
          variant="sm"
          tone="muted"
          accessibilityRole="link"
          className="underline"
          onPress={() => Linking.openURL(credit.url).catch(() => undefined)}
        >
          {credit.text}
        </Text>
      ) : null}
      <Button
        variant="ghost"
        size="xs"
        accessibilityState={{ expanded: isOpen }}
        className="relative -start-(--density-8) self-start"
        onPress={() => setOpen((current) => !current)}
      >
        {isOpen
          ? "Show less"
          : video.chapters
            ? "Show more and chapters"
            : "Show more"}
      </Button>
    </View>
  )
}

function VideoUpNext({
  isTab = false,
}: {
  /** The tab over it already says its name. */
  isTab?: boolean
}) {
  const { playsNext, setPlaysNext, upNext } = useVideoContext()
  return (
    <View className="gap-(--density-12)">
      <View className="min-h-(--density-32) flex-row items-center justify-between gap-(--density-12)">
        {isTab ? (
          <Text tone="muted" className="flex-1">
            Play the next one by itself
          </Text>
        ) : (
          <>
            <Text variant="h4" className="flex-1">
              Up next
            </Text>
            <Text variant="sm" tone="muted">
              Autoplay
            </Text>
          </>
        )}
        <Switch
          size="sm"
          accessibilityLabel="Play the next one by itself"
          checked={playsNext}
          onCheckedChange={setPlaysNext}
        />
      </View>
      {upNext.map((video) => (
        <VideoRow key={video.id} video={video} />
      ))}
    </View>
  )
}
