"use client"

import * as React from "react"
import { cn } from "cn"

import {
  VideoChannelAvatar,
  VideoMenu,
} from "@/registry/bases/__base__/blocks/video-01/components/video-controls"
import { useVideoContext } from "@/registry/bases/__base__/blocks/video-01/hooks/use-video"
import {
  formatAgo,
  formatViews,
  type VideoItem,
} from "@/registry/bases/__base__/blocks/video-01/lib/video-model"
import { formatVideoTime } from "@/registry/bases/__base__/lib/video-player-model"
import { VideoPlayer } from "@/registry/bases/__base__/ui/video-player"

/** A pointer that rests here means it; one passing by doesn't. */
const PREVIEW_DELAY = 500

function usePreview() {
  const [isShown, setShown] = React.useState(false)
  const timer = React.useRef<ReturnType<typeof setTimeout>>(undefined)
  React.useEffect(() => () => clearTimeout(timer.current), [])
  return {
    isShown,
    onPointerEnter: (event: React.PointerEvent) => {
      if (event.pointerType !== "mouse") return
      timer.current = setTimeout(() => setShown(true), PREVIEW_DELAY)
    },
    onPointerLeave: () => {
      clearTimeout(timer.current)
      setShown(false)
    },
  }
}

/** The poster, how long it runs and how far you got. */
export function VideoPicture({
  video,
  isPreviewing = false,
  className,
}: {
  video: VideoItem
  /** Plays it in place, without sound. */
  isPreviewing?: boolean
  className?: string
}) {
  const { getProgress } = useVideoContext()
  const progress = getProgress(video)
  return (
    <div
      className={cn(
        "relative aspect-video overflow-hidden rounded-(--radius-surface) bg-muted",
        className
      )}
    >
      <img
        src={video.poster}
        alt=""
        loading="lazy"
        className="absolute inset-0 size-full object-cover"
      />
      {isPreviewing && (
        <VideoPlayer
          src={video.src}
          poster={video.poster}
          controls={false}
          autoPlay
          muted
          loop
          aria-hidden
          className="pointer-events-none absolute inset-0 size-full rounded-none motion-reduce:hidden"
        />
      )}
      {!isPreviewing && (
        <span className="absolute end-(--density-6) bottom-(--density-6) rounded-(--radius-mark) bg-black/75 px-(--density-6) type-sm font-medium text-white tabular-nums">
          {formatVideoTime(video.seconds)}
        </span>
      )}
      {progress > 0 && (
        <span className="absolute inset-x-0 bottom-0 h-1 bg-white/35">
          <span
            className="block h-full bg-primary"
            style={{ width: `${progress * 100}%` }}
          />
          <span className="sr-only">{Math.round(progress * 100)}% watched</span>
        </span>
      )}
    </div>
  )
}

/** The title opens the video, from anywhere on its card. */
const TITLE =
  "block w-full text-start outline-none after:absolute after:inset-0 after:rounded-(--radius-surface) focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-offset-2 focus-visible:after:ring-offset-background"

/** A video in a grid. */
export function VideoCard({
  video,
  hasChannel = true,
}: {
  video: VideoItem
  /** Off on the channel's own page. */
  hasChannel?: boolean
}) {
  const { getChannel, now, open, watch } = useVideoContext()
  const channel = getChannel(video.channelId)
  const { isShown, ...hover } = usePreview()
  return (
    <li
      className="relative flex min-w-0 flex-col gap-(--density-12)"
      {...hover}
    >
      <VideoPicture video={video} isPreviewing={isShown} />
      <div className="flex min-w-0 items-start gap-(--density-12)">
        {hasChannel && channel && (
          <VideoChannelAvatar channel={channel} className="mt-0.5" />
        )}
        <div className="flex min-w-0 flex-1 flex-col gap-(--density-4)">
          <h3 className="type-h4">
            <button
              type="button"
              className={TITLE}
              onClick={() => watch(video)}
            >
              <span className="line-clamp-2 text-pretty">{video.title}</span>
            </button>
          </h3>
          <div className="type-base text-muted-foreground">
            {hasChannel && channel && (
              <button
                type="button"
                className="relative z-1 block max-w-full rounded-(--radius-mark) text-start outline-none after:absolute after:inset-x-0 after:-inset-y-1 hover:text-foreground focus-visible:ring-1 focus-visible:ring-ring"
                onClick={() => open({ kind: "channel", id: channel.id })}
              >
                <span className="block truncate">{channel.name}</span>
              </button>
            )}
            <p className="truncate">
              {formatViews(video.views)} · {formatAgo(video.at, now)}
            </p>
          </div>
        </div>
        <VideoMenu video={video} />
      </div>
    </li>
  )
}

/** A video in a list: Up next, History and what a search found. */
export function VideoRow({
  video,
  size = "default",
  note,
  onRemove,
}: {
  video: VideoItem
  size?: "sm" | "default"
  /** In place of when it was posted. */
  note?: string
  onRemove?: React.ComponentProps<typeof VideoMenu>["onRemove"]
}) {
  const { getChannel, now, watch } = useVideoContext()
  const channel = getChannel(video.channelId)
  return (
    <li
      data-size={size}
      className="group/row relative flex min-w-0 items-start gap-(--density-12)"
    >
      <VideoPicture
        video={video}
        className="w-[min(40%,9.5rem)] shrink-0 rounded-(--radius-control) group-data-[size=default]/row:sm:w-60"
      />
      <div className="flex min-w-0 flex-1 flex-col gap-(--density-4) group-data-[size=default]/row:sm:py-(--density-4)">
        <h3 className="type-base font-medium group-data-[size=default]/row:sm:type-h4">
          <button type="button" className={TITLE} onClick={() => watch(video)}>
            <span className="line-clamp-2 text-pretty">{video.title}</span>
          </button>
        </h3>
        <div className="type-sm text-muted-foreground">
          <p className="truncate">{channel?.name}</p>
          <p className="truncate">
            {formatViews(video.views)} · {note ?? formatAgo(video.at, now)}
          </p>
        </div>
      </div>
      <VideoMenu video={video} onRemove={onRemove} />
    </li>
  )
}

/** A short in a shelf: its own shape, with the title over it. */
export function VideoShortCard({ video }: { video: VideoItem }) {
  const { watch } = useVideoContext()
  const { isShown, ...hover } = usePreview()
  return (
    <li className="relative min-w-0 snap-start" {...hover}>
      <div className="relative aspect-9/16 overflow-hidden rounded-(--radius-surface) bg-muted">
        <img
          src={video.poster}
          alt=""
          loading="lazy"
          className="absolute inset-0 size-full object-cover"
        />
        {isShown && (
          <VideoPlayer
            src={video.src}
            poster={video.poster}
            controls={false}
            autoPlay
            muted
            loop
            aria-hidden
            className="pointer-events-none absolute inset-0 aspect-auto size-full rounded-none motion-reduce:hidden"
          />
        )}
        <div className="absolute inset-x-0 bottom-0 bg-linear-to-t from-black/75 to-transparent p-(--density-12) pt-(--density-48) text-white">
          <h3 className="type-base font-medium">
            <button
              type="button"
              className={TITLE}
              onClick={() => watch(video)}
            >
              <span className="line-clamp-2 text-pretty">{video.title}</span>
            </button>
          </h3>
          <p className="type-sm text-white/80">{formatViews(video.views)}</p>
        </div>
      </div>
    </li>
  )
}
