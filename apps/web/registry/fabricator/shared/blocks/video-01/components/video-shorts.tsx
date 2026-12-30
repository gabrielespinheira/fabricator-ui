"use client"

import * as React from "react"
import { cn } from "cn"

import {
  useVideoActions,
  VideoChannelAvatar,
  VideoIconButton,
  VideoSubscribeButton,
} from "@/registry/bases/__base__/blocks/video-01/components/video-controls"
import { videoIcons } from "@/registry/bases/__base__/blocks/video-01/components/video-icons"
import { useVideoContext } from "@/registry/bases/__base__/blocks/video-01/hooks/use-video"
import {
  formatCount,
  getShorts,
  type VideoItem,
} from "@/registry/bases/__base__/blocks/video-01/lib/video-model"
import { getScrollBehavior } from "@/registry/bases/__base__/lib/motion-policy"
import { AppShellContent } from "@/registry/bases/__base__/ui/app-shell"
import {
  VideoPlayer,
  type VideoPlayerActions,
} from "@/registry/bases/__base__/ui/video-player"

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
  const pages = React.useRef<(HTMLElement | null)[]>([])

  // The one it was opened on is in view from the first frame.
  const first = React.useRef(index)
  React.useLayoutEffect(() => {
    pages.current[first.current]?.scrollIntoView({
      block: "start",
      behavior: "instant",
    })
  }, [])

  React.useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries)
          if (entry.isIntersecting)
            setIndex(pages.current.indexOf(entry.target as HTMLElement))
      },
      { threshold: 0.6 }
    )
    for (const page of pages.current) if (page) observer.observe(page)
    return () => observer.disconnect()
  }, [])

  function go(step: number) {
    const page = pages.current[index + step]
    page?.scrollIntoView({
      block: "start",
      behavior: getScrollBehavior(page),
    })
  }

  return (
    <div
      className={cn(
        "relative flex min-h-0 flex-1 flex-col",
        isPhone && "bg-black"
      )}
      onKeyDown={(event) => {
        const step = { ArrowDown: 1, ArrowUp: -1 }[event.key]
        if (!step) return
        event.preventDefault()
        go(step)
      }}
    >
      <AppShellContent
        aria-label="Shorts"
        className="snap-y snap-mandatory [scrollbar-width:none]"
      >
        {shorts.map((video, at) => (
          <VideoShort
            key={video.id}
            ref={(element) => {
              pages.current[at] = element
            }}
            video={video}
            isPhone={isPhone}
            isActive={at === index}
            isNear={Math.abs(at - index) <= 1}
            isMuted={isMuted}
            onMutedChange={setMuted}
          />
        ))}
      </AppShellContent>
      {!isPhone && (
        <div className="absolute end-(--density-24) top-1/2 flex -translate-y-1/2 flex-col gap-(--density-8)">
          <VideoIconButton
            label="Previous short"
            variant="outline"
            size="icon-lg"
            className="rounded-full"
            disabled={index === 0}
            onClick={() => go(-1)}
          >
            {videoIcons.previous}
          </VideoIconButton>
          <VideoIconButton
            label="Next short"
            variant="outline"
            size="icon-lg"
            className="rounded-full"
            disabled={index === shorts.length - 1}
            onClick={() => go(1)}
          >
            {videoIcons.next}
          </VideoIconButton>
        </div>
      )}
    </div>
  )
}

function VideoShort({
  ref,
  video,
  isPhone,
  isActive,
  isNear,
  isMuted,
  onMutedChange,
}: {
  ref: React.Ref<HTMLElement>
  video: VideoItem
  isPhone: boolean
  isActive: boolean
  /** Next to the one in view, so it's ready before it's swiped to. */
  isNear: boolean
  isMuted: boolean
  onMutedChange: (isMuted: boolean) => void
}) {
  const { getChannel, open } = useVideoContext()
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

  const actions = (
    <div
      className={cn(
        "flex shrink-0 flex-col items-center",
        isPhone
          ? "gap-(--density-16) text-white"
          : "gap-(--density-14) self-end pb-(--density-8) text-foreground"
      )}
    >
      <ShortAction
        label={isLiked ? "Unlike" : "Like"}
        caption={formatCount(likes)}
        isPressed={isLiked}
        isPhone={isPhone}
        onClick={like}
      >
        {videoIcons.liked}
      </ShortAction>
      <ShortAction
        label={isSaved ? "Remove from Watch later" : "Save to Watch later"}
        caption={isSaved ? "Saved" : "Save"}
        isPressed={isSaved}
        isPhone={isPhone}
        onClick={save}
      >
        {videoIcons.later}
      </ShortAction>
      <ShortAction
        label="Copy link"
        caption="Share"
        isPhone={isPhone}
        onClick={() => share()}
      >
        {videoIcons.share}
      </ShortAction>
      <ShortAction
        label={isMuted ? "Unmute" : "Mute"}
        caption="Sound"
        isPhone={isPhone}
        onClick={() => onMutedChange(!isMuted)}
      >
        {isMuted ? videoIcons.muted : videoIcons.sound}
      </ShortAction>
    </div>
  )

  return (
    <article
      ref={ref}
      aria-label={video.title}
      inert={!isActive}
      className="flex h-full snap-start snap-always items-center justify-center gap-(--density-16) data-desktop:py-(--density-16)"
      data-desktop={isPhone ? undefined : ""}
    >
      <div
        className={cn(
          "relative h-full overflow-hidden",
          isPhone
            ? "w-full"
            : "aspect-9/16 max-h-[52rem] rounded-(--radius-surface)"
        )}
      >
        {isNear ? (
          <VideoPlayer
            actionsRef={playerRef}
            src={video.src}
            poster={video.poster}
            controls={false}
            loop
            muted={isMuted}
            aria-label={video.title}
            onPlayingChange={setPlaying}
            className="absolute inset-0 aspect-auto size-full rounded-none bg-transparent [&_[data-slot=video-player-video]]:object-cover"
          />
        ) : (
          <img
            src={video.poster}
            alt=""
            className="absolute inset-0 size-full object-cover"
          />
        )}
        <button
          type="button"
          aria-label={isPlaying ? "Pause" : "Play"}
          className="group/play absolute inset-0 flex items-center justify-center outline-none"
          onClick={() =>
            isPlaying ? playerRef.current?.pause() : playerRef.current?.play()
          }
        >
          <span
            data-playing={isPlaying ? "" : undefined}
            className="flex size-16 items-center justify-center rounded-full bg-black/45 text-white opacity-100 transition-[opacity,scale] duration-move ease-move group-focus-visible/play:ring-2 group-focus-visible/play:ring-white data-playing:scale-90 data-playing:opacity-0 group-focus-visible/play:data-playing:opacity-100 [&_svg]:size-7 [&_svg]:fill-current"
          >
            {isPlaying ? videoIcons.pause : videoIcons.play}
          </span>
        </button>
        <div
          className={cn(
            "pointer-events-none absolute inset-x-0 bottom-0 flex items-end gap-(--density-12) bg-linear-to-t from-black/70 to-transparent p-(--density-16) pt-(--density-gap-64) text-white [&_a]:pointer-events-auto [&_button]:pointer-events-auto",
            isPhone &&
              "pb-[calc(var(--app-shell-bottom-clearance,0px)+var(--density-8))]"
          )}
        >
          <div className="flex min-w-0 flex-1 flex-col gap-(--density-12)">
            {channel && (
              <div className="flex min-w-0 items-center gap-(--density-8)">
                <VideoChannelAvatar channel={channel} />
                <button
                  type="button"
                  className="min-w-0 truncate rounded-(--radius-mark) type-base font-medium outline-none hover:underline focus-visible:ring-1 focus-visible:ring-white"
                  onClick={() => open({ kind: "channel", id: channel.id })}
                >
                  {channel.name}
                </button>
                <VideoSubscribeButton
                  channel={channel}
                  className="shrink-0 aria-pressed:border-white/40 aria-pressed:bg-black/25 aria-pressed:text-white"
                />
              </div>
            )}
            <h2 className="type-h4 text-balance">{video.title}</h2>
          </div>
          {isPhone && actions}
        </div>
      </div>
      {!isPhone && actions}
    </article>
  )
}

function ShortAction({
  label,
  caption,
  isPhone,
  children,
  ...props
}: React.ComponentProps<typeof VideoIconButton> & {
  caption: string
  isPhone: boolean
}) {
  return (
    <div className="flex flex-col items-center gap-(--density-4)">
      <VideoIconButton
        label={label}
        variant={isPhone ? "ghost" : "outline"}
        size="icon-lg"
        className={cn(
          "rounded-full aria-pressed:[&_svg]:fill-current",
          isPhone &&
            "bg-black/35 text-white hover:bg-black/50 hover:text-white aria-pressed:bg-black/35 aria-pressed:text-white"
        )}
        {...props}
      >
        {children}
      </VideoIconButton>
      <span aria-hidden className="type-sm font-medium tabular-nums">
        {caption}
      </span>
    </div>
  )
}
