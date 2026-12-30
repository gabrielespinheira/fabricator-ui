"use client"

import * as React from "react"

import { VideoRow } from "@/registry/bases/__base__/blocks/video-01/components/video-card"
import {
  notifyVideo,
  VideoChannelAvatar,
  VideoSubscribeButton,
} from "@/registry/bases/__base__/blocks/video-01/components/video-controls"
import {
  VideoGrid,
  VideoShelf,
} from "@/registry/bases/__base__/blocks/video-01/components/video-home"
import { videoIcons } from "@/registry/bases/__base__/blocks/video-01/components/video-icons"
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
import { Button } from "@/registry/bases/__base__/ui/button"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/registry/bases/__base__/ui/empty"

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
    <Empty className="min-h-full">
      <EmptyHeader>
        <EmptyMedia variant="icon">{icon}</EmptyMedia>
        <EmptyTitle>{title}</EmptyTitle>
        <EmptyDescription>{description}</EmptyDescription>
      </EmptyHeader>
      {children && <EmptyContent>{children}</EmptyContent>}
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
        icon={videoIcons.subscriptions}
        title="No subscriptions yet"
        description="Subscribe to a channel, and what it posts shows here."
      >
        <Button size="sm" onClick={() => show({ kind: "home" })}>
          Find something to watch
        </Button>
      </VideoEmpty>
    )
  return (
    <div className="flex flex-col gap-(--density-gap-24)">
      {isPhone && (
        <ul
          aria-label="Channels"
          className="-mx-(--app-shell-content-gutter) flex [scrollbar-width:none] gap-(--density-8) overflow-x-auto overscroll-x-contain px-[calc(var(--app-shell-content-gutter)-var(--density-10))] py-1"
        >
          {followed.map((channel) => (
            <li key={channel.id} className="w-20 shrink-0">
              <button
                type="button"
                className="flex w-full flex-col items-center gap-(--density-6) rounded-(--radius-control) type-sm outline-none focus-visible:ring-1 focus-visible:ring-ring"
                onClick={() => open({ kind: "channel", id: channel.id })}
              >
                <VideoChannelAvatar channel={channel} className="size-14" />
                <span className="line-clamp-2 max-w-full text-balance">
                  {channel.name}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <h2 className="sr-only">Newest</h2>
      <VideoGrid videos={getSubscribed(videos, library)} />
    </div>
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
export function VideoListView({ list }: { list: VideoListId }) {
  const { library, now, takeOut, videos } = useVideoContext()
  const entries = getListVideos(videos, library, list)
  const label = VIDEO_LISTS.find(({ id }) => id === list)?.label ?? ""

  if (entries.length === 0)
    return <VideoEmpty icon={videoIcons[list]} {...EMPTY_LISTS[list]} />

  return (
    <div className="flex flex-col gap-(--density-16)">
      <div className="flex min-h-(--density-32) items-center justify-between">
        <h2 className="type-base text-muted-foreground">
          {entries.length} {entries.length === 1 ? "video" : "videos"}
        </h2>
        {list === "history" && (
          <Button
            variant="ghost"
            size="sm"
            className="-me-(--density-8)"
            onClick={() =>
              notifyVideo("History cleared", {
                label: "Undo",
                onSelect: takeOut("history", "all"),
              })
            }
          >
            Clear history
          </Button>
        )}
      </div>
      <ul className="flex flex-col gap-(--density-16)">
        {entries.map((video) => {
          const visit = library.history.find(
            ({ videoId }) => videoId === video.id
          )
          return (
            <VideoRow
              key={video.id}
              video={video}
              note={
                list === "history" && visit
                  ? `Watched ${formatAgo(visit.at, now).toLowerCase()}`
                  : undefined
              }
              onRemove={{
                label: `Remove from ${label}`,
                onSelect: () =>
                  notifyVideo(`Removed from ${label}`, {
                    label: "Undo",
                    onSelect: takeOut(list, video.id),
                  }),
              }}
            />
          )
        })}
      </ul>
    </div>
  )
}

/** A phone's You: the start of each list. */
export function VideoLibraryView() {
  const { library, open, videos } = useVideoContext()
  return (
    <div className="flex flex-col gap-(--density-gap-32)">
      {VIDEO_LISTS.map(({ id, label }) => {
        const entries = getListVideos(videos, library, id)
        return (
          <section
            key={id}
            aria-labelledby={`video-list-${id}`}
            className="flex flex-col gap-(--density-12)"
          >
            <div className="flex min-h-(--density-32) items-center justify-between">
              <h2 id={`video-list-${id}`} className="type-h4">
                {label}
              </h2>
              {entries.length > 0 && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="-me-(--density-8)"
                  aria-label={`See all of ${label}`}
                  onClick={() => open({ kind: "list", list: id })}
                >
                  See all
                </Button>
              )}
            </div>
            {entries.length === 0 ? (
              <p className="type-base text-muted-foreground">
                {EMPTY_LISTS[id].description}
              </p>
            ) : (
              <ul className="flex flex-col gap-(--density-12)">
                {entries.slice(0, 2).map((video) => (
                  <VideoRow key={video.id} video={video} size="sm" />
                ))}
              </ul>
            )}
          </section>
        )
      })}
    </div>
  )
}

export function VideoChannelView({ channel }: { channel: VideoChannel }) {
  const { library, videos } = useVideoContext()
  const posted = videos.filter(({ channelId }) => channelId === channel.id)
  const shorts = posted.filter(({ kind }) => kind === "short")
  const films = posted.filter(({ kind }) => kind === "video")
  const isSubscribed = library.subscriptions.includes(channel.id)
  return (
    <div className="flex flex-col gap-(--density-gap-32)">
      <div className="flex flex-wrap items-center gap-x-(--density-20) gap-y-(--density-16)">
        <VideoChannelAvatar channel={channel} className="size-20 sm:size-24" />
        <div className="min-w-0 flex-1">
          <h1 className="type-h2 text-balance">{channel.name}</h1>
          <p className="type-base text-muted-foreground">
            {formatCount(channel.subscribers + (isSubscribed ? 1 : 0))}{" "}
            subscribers · {posted.length}{" "}
            {posted.length === 1 ? "video" : "videos"}
          </p>
          <p className="mt-(--density-4) type-base text-pretty">
            {channel.about}
          </p>
        </div>
        <VideoSubscribeButton
          channel={channel}
          size="default"
          className="max-sm:w-full"
        />
      </div>
      {films.length > 0 && (
        <section aria-label="Videos">
          <h2 className="sr-only">Videos</h2>
          <VideoGrid videos={films} hasChannel={false} />
        </section>
      )}
      {shorts.length > 0 && (
        <section
          aria-labelledby="video-channel-shorts"
          className="flex flex-col gap-(--density-12)"
        >
          <h2 id="video-channel-shorts" className="type-h4">
            Shorts
          </h2>
          <VideoShelf videos={shorts} />
        </section>
      )}
    </div>
  )
}

/** What the words found, or topics to start from. */
export function VideoSearchView({ query }: { query: string }) {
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
      <section className="flex flex-col gap-(--density-12)">
        <h2 className="type-h4">Topics</h2>
        <div className="flex flex-wrap gap-(--density-8)">
          {getTopics(videos)
            .slice(1)
            .map((topic) => (
              <Button
                key={topic}
                size="sm"
                variant="outline"
                onClick={() => search(topic)}
              >
                {topic}
              </Button>
            ))}
        </div>
      </section>
    )

  return (
    <>
      <h2 aria-live="polite" className="sr-only">
        {found.length} {found.length === 1 ? "video" : "videos"} found
      </h2>
      {found.length === 0 && people.length === 0 ? (
        <VideoEmpty
          icon={videoIcons.search}
          title={`Nothing for “${words}”`}
          description="Try fewer words, a channel’s name or a topic."
        />
      ) : (
        <div className="flex flex-col gap-(--density-gap-24)">
          {people.map((channel) => (
            <VideoChannelRow key={channel.id} channel={channel} />
          ))}
          <ul className="flex flex-col gap-(--density-16)">
            {found.map((video) => (
              <VideoRow key={video.id} video={video} />
            ))}
          </ul>
        </div>
      )}
    </>
  )
}

/** A channel with its Subscribe button: in a search, and under a video. */
export function VideoChannelRow({ channel }: { channel: VideoChannel }) {
  const { library, open } = useVideoContext()
  const isSubscribed = library.subscriptions.includes(channel.id)
  return (
    <div className="flex min-w-0 items-center gap-(--density-12)">
      <VideoChannelAvatar channel={channel} size="lg" />
      <div className="min-w-0 flex-1">
        <button
          type="button"
          className="block max-w-full truncate rounded-(--radius-mark) text-start type-base font-medium outline-none hover:underline focus-visible:ring-1 focus-visible:ring-ring"
          onClick={() => open({ kind: "channel", id: channel.id })}
        >
          {channel.name}
        </button>
        <p className="truncate type-sm text-muted-foreground">
          {formatCount(channel.subscribers + (isSubscribed ? 1 : 0))}{" "}
          subscribers
        </p>
      </div>
      <VideoSubscribeButton channel={channel} />
    </div>
  )
}
