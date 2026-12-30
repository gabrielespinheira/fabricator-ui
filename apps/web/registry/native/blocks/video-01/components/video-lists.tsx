import * as React from "react"
import {
  ClockIcon,
  HistoryIcon,
  SearchIcon,
  ThumbsUpIcon,
  TvIcon,
} from "@fabricator-ui/icons-react-native"
import { Pressable, View } from "react-native"

import { useVideoContext } from "@/registry/bases/__base__/blocks/video-01/hooks/use-video"
import {
  formatAgo,
  formatCount,
  getListVideos,
  getSubscribed,
  getTopics,
  searchVideos,
  VIDEO_LISTS,
  type VideoChannel,
  type VideoListId,
} from "@/registry/bases/__base__/blocks/video-01/lib/video-model"
import { VideoRow } from "@/registry/native/blocks/video-01/components/video-card"
import {
  notifyVideo,
  VideoChannelAvatar,
  VideoSubscribeButton,
} from "@/registry/native/blocks/video-01/components/video-controls"
import {
  VideoGrid,
  VideoShelf,
  VideoStrip,
} from "@/registry/native/blocks/video-01/components/video-home"
import { Button } from "@/registry/native/ui/button"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/registry/native/ui/empty"
import { Text } from "@/registry/native/ui/text"

export const LIST_ICONS = {
  history: <HistoryIcon />,
  later: <ClockIcon />,
  liked: <ThumbsUpIcon />,
}

function VideoEmpty({
  icon,
  title,
  description,
  children,
}: {
  icon: React.ReactNode
  title: string
  description: string
  children?: React.ReactNode
}) {
  return (
    <Empty className="py-(--density-48)">
      <EmptyHeader>
        <EmptyMedia variant="icon">{icon}</EmptyMedia>
        <EmptyTitle>{title}</EmptyTitle>
        <EmptyDescription>{description}</EmptyDescription>
      </EmptyHeader>
      {children ? <EmptyContent>{children}</EmptyContent> : null}
    </Empty>
  )
}

/** What the channels you follow posted, the newest first. */
export function VideoSubscriptions({ isPhone }: { isPhone: boolean }) {
  const { channels, library, open, show, videos } = useVideoContext()
  const followed = channels.filter(({ id }) =>
    library.subscriptions.includes(id)
  )
  if (followed.length === 0)
    return (
      <VideoEmpty
        icon={<TvIcon />}
        title="No subscriptions yet"
        description="Subscribe to a channel, and what it posts shows here."
      >
        <Button size="sm" onPress={() => show({ kind: "home" })}>
          Find something to watch
        </Button>
      </VideoEmpty>
    )
  return (
    <View className="gap-(--density-gap-24)">
      {isPhone ? (
        <VideoStrip accessibilityLabel="Channels">
          <View className="relative -start-(--density-10) flex-row gap-(--density-8)">
            {followed.map((channel) => (
              <Pressable
                key={channel.id}
                accessibilityRole="button"
                onPress={() => open({ kind: "channel", id: channel.id })}
                className="w-20 items-center gap-(--density-6) active:opacity-60"
              >
                <VideoChannelAvatar channel={channel} className="size-14" />
                <Text variant="sm" numberOfLines={2} className="text-center">
                  {channel.name}
                </Text>
              </Pressable>
            ))}
          </View>
        </VideoStrip>
      ) : null}
      <VideoGrid videos={getSubscribed(videos, library)} />
    </View>
  )
}

const EMPTY_LISTS: Record<VideoListId, { title: string; description: string }> =
  {
    history: {
      title: "Nothing watched yet",
      description: "Videos you start show here, where you left them.",
    },
    later: {
      title: "Nothing saved for later",
      description: "Save a video from its menu, and it waits here.",
    },
    liked: {
      title: "No likes yet",
      description: "Videos you like are kept here.",
    },
  }

/** History, Watch later or Liked. */
export function VideoListView({
  list,
  isPhone,
}: {
  list: VideoListId
  isPhone: boolean
}) {
  const { library, now, takeOut, videos } = useVideoContext()
  const entries = getListVideos(videos, library, list)
  const label = VIDEO_LISTS.find(({ id }) => id === list)?.label ?? ""

  if (entries.length === 0)
    return <VideoEmpty icon={LIST_ICONS[list]} {...EMPTY_LISTS[list]} />

  return (
    <View className="gap-(--density-16)">
      <View className="min-h-(--density-32) flex-row items-center justify-between">
        <Text tone="muted">
          {`${entries.length} ${entries.length === 1 ? "video" : "videos"}`}
        </Text>
        {list === "history" ? (
          <Button
            variant="ghost"
            size="sm"
            className="relative start-(--density-8)"
            onPress={() =>
              notifyVideo("History cleared", {
                label: "Undo",
                onPress: takeOut("history", "all"),
              })
            }
          >
            Clear history
          </Button>
        ) : null}
      </View>
      {entries.map((video) => {
        const visit = library.history.find(
          ({ videoId }) => videoId === video.id
        )
        return (
          <VideoRow
            key={video.id}
            video={video}
            isLarge={!isPhone}
            note={
              list === "history" && visit
                ? `Watched ${formatAgo(visit.at, now).toLowerCase()}`
                : undefined
            }
            onRemove={{
              label: `Remove from ${label}`,
              onPress: () =>
                notifyVideo(`Removed from ${label}`, {
                  label: "Undo",
                  onPress: takeOut(list, video.id),
                }),
            }}
          />
        )
      })}
    </View>
  )
}

/** A phone's You: the start of each list. */
export function VideoLibraryView() {
  const { library, open, videos } = useVideoContext()
  return (
    <View className="gap-(--density-gap-32)">
      {VIDEO_LISTS.map(({ id, label }) => {
        const entries = getListVideos(videos, library, id)
        return (
          <View key={id} className="gap-(--density-12)">
            <View className="min-h-(--density-32) flex-row items-center justify-between">
              <Text variant="h4">{label}</Text>
              {entries.length > 0 ? (
                <Button
                  variant="ghost"
                  size="sm"
                  className="relative start-(--density-8)"
                  accessibilityLabel={`See all of ${label}`}
                  onPress={() => open({ kind: "list", list: id })}
                >
                  See all
                </Button>
              ) : null}
            </View>
            {entries.length === 0 ? (
              <Text tone="muted">{EMPTY_LISTS[id].description}</Text>
            ) : (
              entries
                .slice(0, 2)
                .map((video) => <VideoRow key={video.id} video={video} />)
            )}
          </View>
        )
      })}
    </View>
  )
}

export function VideoChannelView({
  channel,
  isPhone,
}: {
  channel: VideoChannel
  isPhone: boolean
}) {
  const { library, videos } = useVideoContext()
  const posted = videos.filter(({ channelId }) => channelId === channel.id)
  const shorts = posted.filter(({ kind }) => kind === "short")
  const films = posted.filter(({ kind }) => kind === "video")
  const isSubscribed = library.subscriptions.includes(channel.id)
  return (
    <View className="gap-(--density-gap-32)">
      <View className="gap-(--density-16)">
        <View className="flex-row items-center gap-(--density-20)">
          <VideoChannelAvatar channel={channel} className="size-20" />
          <View className="min-w-0 flex-1">
            <Text variant="h2">{channel.name}</Text>
            <Text tone="muted">
              {`${formatCount(channel.subscribers + (isSubscribed ? 1 : 0))} subscribers · ${posted.length} ${posted.length === 1 ? "video" : "videos"}`}
            </Text>
            <Text className="mt-(--density-4)">{channel.about}</Text>
          </View>
          {isPhone ? null : (
            <VideoSubscribeButton channel={channel} size="default" />
          )}
        </View>
        {isPhone ? (
          <VideoSubscribeButton
            channel={channel}
            size="default"
            className="self-stretch"
          />
        ) : null}
      </View>
      {films.length > 0 ? (
        <VideoGrid videos={films} hasChannel={false} />
      ) : null}
      {shorts.length > 0 ? (
        <View className="gap-(--density-12)">
          <Text variant="h4">Shorts</Text>
          <VideoShelf videos={shorts} />
        </View>
      ) : null}
    </View>
  )
}

/** What the words found, or topics to start from. */
export function VideoSearchView({
  query,
  isPhone,
}: {
  query: string
  isPhone: boolean
}) {
  const { channels, search, videos } = useVideoContext()
  const words = query.trim()
  const found = searchVideos(videos, channels, words)
  const people = words
    ? channels.filter(({ name }) =>
        name.toLowerCase().includes(words.toLowerCase())
      )
    : []

  if (!words)
    return (
      <View className="gap-(--density-12)">
        <Text variant="h4">Topics</Text>
        <View className="flex-row flex-wrap gap-(--density-8)">
          {getTopics(videos)
            .slice(1)
            .map((topic) => (
              <Button
                key={topic}
                size="sm"
                variant="outline"
                onPress={() => search(topic)}
              >
                {topic}
              </Button>
            ))}
        </View>
      </View>
    )

  if (found.length === 0 && people.length === 0)
    return (
      <VideoEmpty
        icon={<SearchIcon />}
        title={`Nothing for “${words}”`}
        description="Try fewer words, a channel’s name or a topic."
      />
    )

  return (
    <View className="gap-(--density-16)">
      {people.map((channel) => (
        <VideoChannelRow key={channel.id} channel={channel} />
      ))}
      {found.map((video) => (
        <VideoRow key={video.id} video={video} isLarge={!isPhone} />
      ))}
    </View>
  )
}

/** A channel with its Subscribe button: in a search, and under a video. */
export function VideoChannelRow({ channel }: { channel: VideoChannel }) {
  const { library, open } = useVideoContext()
  const isSubscribed = library.subscriptions.includes(channel.id)
  return (
    <View className="flex-row items-center gap-(--density-12)">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Go to ${channel.name}`}
        onPress={() => open({ kind: "channel", id: channel.id })}
        className="min-w-0 flex-1 flex-row items-center gap-(--density-12) active:opacity-60"
      >
        <VideoChannelAvatar channel={channel} size="lg" />
        <View className="min-w-0 flex-1">
          <Text weight="medium" numberOfLines={1}>
            {channel.name}
          </Text>
          <Text variant="sm" tone="muted" numberOfLines={1}>
            {`${formatCount(channel.subscribers + (isSubscribed ? 1 : 0))} subscribers`}
          </Text>
        </View>
      </Pressable>
      <VideoSubscribeButton channel={channel} />
    </View>
  )
}
