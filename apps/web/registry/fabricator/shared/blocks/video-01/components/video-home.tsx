"use client"

import * as React from "react"

import {
  VideoCard,
  VideoShortCard,
} from "@/registry/bases/__base__/blocks/video-01/components/video-card"
import { videoIcons } from "@/registry/bases/__base__/blocks/video-01/components/video-icons"
import { useVideoContext } from "@/registry/bases/__base__/blocks/video-01/hooks/use-video"
import {
  ALL_TOPICS,
  getFeed,
  getShorts,
  getTopics,
  type VideoItem,
} from "@/registry/bases/__base__/blocks/video-01/lib/video-model"
import { Button } from "@/registry/bases/__base__/ui/button"
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@/registry/bases/__base__/ui/toggle-group"

/** Videos in as many columns as fit, up to three. */
export function VideoGrid({
  videos,
  hasChannel,
}: {
  videos: readonly VideoItem[]
  hasChannel?: boolean
}) {
  return (
    <div className="@container">
      <ul className="grid gap-x-(--density-16) gap-y-(--density-gap-32) @min-[34rem]:grid-cols-2 @min-[56rem]:grid-cols-3">
        {videos.map((video) => (
          <VideoCard key={video.id} video={video} hasChannel={hasChannel} />
        ))}
      </ul>
    </div>
  )
}

/** A row of shorts. It scrolls sideways where they don't all fit. */
export function VideoShelf({ videos }: { videos: readonly VideoItem[] }) {
  return (
    <ul
      aria-label="Shorts"
      className="-mx-(--app-shell-content-gutter) grid scroll-px-(--app-shell-content-gutter) [scrollbar-width:none] auto-cols-[minmax(10rem,17.5rem)] grid-flow-col gap-(--density-12) overflow-x-auto overscroll-x-contain scroll-smooth px-(--app-shell-content-gutter) py-1 max-sm:snap-x"
    >
      {videos.map((video) => (
        <VideoShortCard key={video.id} video={video} />
      ))}
    </ul>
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
    <div className="flex flex-col gap-(--density-gap-24)">
      <div className="-mx-(--app-shell-content-gutter) [scrollbar-width:none] overflow-x-auto overscroll-x-contain px-(--app-shell-content-gutter)">
        <ToggleGroup
          aria-label="Topics"
          size="sm"
          className="w-max"
          value={[topic]}
          onValueChange={([next]) => next && setTopic(next)}
        >
          {getTopics(videos).map((entry) => (
            <ToggleGroupItem key={entry} value={entry}>
              {entry}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>
      <div className="flex flex-col gap-(--density-gap-40)">
        <section aria-label={topic === ALL_TOPICS ? "For you" : topic}>
          <h2 className="sr-only">
            {topic === ALL_TOPICS ? "For you" : topic}
          </h2>
          <VideoGrid videos={shorts.length > 0 ? feed.slice(0, first) : feed} />
        </section>
        {shorts.length > 0 && (
          <>
            <section
              aria-labelledby="video-shorts"
              className="flex flex-col gap-(--density-12)"
            >
              <div className="flex items-center justify-between">
                <h2 id="video-shorts" className="type-h4">
                  Shorts
                </h2>
                <Button
                  variant="ghost"
                  size="sm"
                  className="-me-(--density-8)"
                  onClick={() => show({ kind: "shorts" })}
                >
                  {videoIcons.play}
                  Play all
                </Button>
              </div>
              <VideoShelf videos={shorts} />
            </section>
            <section aria-label="More for you">
              <h2 className="sr-only">More for you</h2>
              <VideoGrid videos={feed.slice(first)} />
            </section>
          </>
        )}
      </div>
    </div>
  )
}
