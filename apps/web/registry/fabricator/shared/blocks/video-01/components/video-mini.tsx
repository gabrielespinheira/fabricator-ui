"use client"

import * as React from "react"
import { cn } from "cn"

import { VideoIconButton } from "@/registry/bases/__base__/blocks/video-01/components/video-controls"
import { videoIcons } from "@/registry/bases/__base__/blocks/video-01/components/video-icons"
import { useVideoContext } from "@/registry/bases/__base__/blocks/video-01/hooks/use-video"
import {
  useVideoArrival,
  VIDEO_PICTURE,
} from "@/registry/bases/__base__/blocks/video-01/hooks/use-video-travel"
import { BottomNavAccessory } from "@/registry/bases/__base__/ui/bottom-nav"
import { Button } from "@/registry/bases/__base__/ui/button"
import { VideoPlayer } from "@/registry/bases/__base__/ui/video-player"

function useMini() {
  const video = useVideoContext()
  const pictureRef = React.useRef<HTMLDivElement>(null)
  const expandRef = React.useRef<HTMLButtonElement>(null)
  useVideoArrival(pictureRef, () => expandRef.current?.focus())
  return {
    ...video,
    pictureRef,
    expandRef,
    channel: video.video && video.getChannel(video.video.channelId),
  }
}

/** They come and go with the player's own controls. */
const ON_PICTURE =
  "absolute top-(--density-8) rounded-full bg-black/45 text-white transition-opacity duration-move ease-move hover:bg-black/60 hover:text-white focus-visible:opacity-100 group-has-data-[controls=hidden]/mini:not-focus-visible:opacity-0"

/** What's playing, in the corner of a wide screen. */
export function VideoMiniPlayer() {
  const { video, channel, player, pictureRef, expandRef, expand, close } =
    useMini()
  if (!video) return null
  return (
    <section
      aria-label="Mini player"
      className="absolute end-(--density-16) bottom-(--density-16) z-20 w-80 rounded-(--radius-surface) bg-popover text-popover-foreground shadow-surface-4"
    >
      <div
        ref={pictureRef}
        {...VIDEO_PICTURE}
        className="group/mini relative z-1"
      >
        <VideoPlayer
          {...player}
          src={video.src}
          poster={video.poster}
          tracks={video.tracks}
          variant="compact"
          aria-label={video.title}
          className="rounded-(--radius-surface) rounded-b-none"
        />
        {/* Over the picture, where a toast in this corner doesn't cover them. */}
        <VideoIconButton
          ref={expandRef}
          label="Back to the video (I)"
          className={cn(ON_PICTURE, "start-(--density-8)")}
          onClick={expand}
        >
          {videoIcons.expand}
        </VideoIconButton>
        <VideoIconButton
          label="Close"
          className={cn(ON_PICTURE, "end-(--density-8)")}
          onClick={close}
        >
          {videoIcons.close}
        </VideoIconButton>
      </div>
      <div className="animate-in px-(--density-12) py-(--density-8) duration-move ease-enter fade-in-0">
        <p className="truncate type-base font-medium">{video.title}</p>
        <p className="truncate type-sm text-muted-foreground">
          {channel?.name}
        </p>
      </div>
    </section>
  )
}

/** What's playing, over a phone's tabs. A tap opens its page again. */
export function VideoMiniBar() {
  const { video, channel, player, isPlaying, togglePlay, ...mini } = useMini()
  if (!video) return null
  return (
    <BottomNavAccessory
      aria-label="Mini player"
      role="group"
      // Solid from the start: the picture is still on its way here.
      className="starting:scale-100 starting:opacity-100"
    >
      <div ref={mini.pictureRef} {...VIDEO_PICTURE} className="w-16 shrink-0">
        <VideoPlayer
          {...player}
          src={video.src}
          poster={video.poster}
          controls={false}
          aria-label={video.title}
          className="rounded-(--radius-control)"
        />
      </div>
      <div className="min-w-0 flex-1 animate-in duration-move ease-enter fade-in-0">
        <button
          ref={mini.expandRef}
          type="button"
          aria-label={`Back to ${video.title}`}
          className="block w-full truncate text-start type-base font-medium outline-none after:absolute after:inset-0 after:rounded-(--bottom-nav-wrap-radius) focus-visible:after:ring-2 focus-visible:after:ring-ring"
          onClick={mini.expand}
        >
          {video.title}
        </button>
        <p className="truncate type-sm text-muted-foreground">
          {channel?.name}
        </p>
      </div>
      <Button
        variant="ghost"
        size="icon"
        className="relative z-1 shrink-0 [&_svg]:fill-current"
        aria-label={isPlaying ? "Pause" : "Play"}
        onClick={togglePlay}
      >
        {isPlaying ? videoIcons.pause : videoIcons.play}
      </Button>
      <Button
        variant="ghost"
        size="icon"
        className="relative z-1 shrink-0"
        aria-label="Close"
        onClick={mini.close}
      >
        {videoIcons.close}
      </Button>
    </BottomNavAccessory>
  )
}
VideoMiniBar.bottomNavPart = "accessory" as const
