"use client"

import * as React from "react"

import { Button } from "@/styles/base-fabricator/ui/button"
import { VideoPlayer } from "@/styles/base-fabricator/ui/video-player"

const VIDEO = {
  // The same id in both places is what keeps it playing.
  playbackId: "docs-trailer",
  src: "/media/sintel-trailer.mp4",
  poster: "/media/sintel-trailer.jpg",
  title: "Sintel, trailer",
}

export function VideoPlayerMove() {
  const [isBrowsing, setIsBrowsing] = React.useState(false)
  return (
    <div className="flex w-full max-w-2xl flex-col gap-(--density-gap-16)">
      <Button
        variant="outline"
        className="self-start"
        onClick={() => setIsBrowsing((value) => !value)}
      >
        {isBrowsing ? "Back to the video" : "Browse while it plays"}
      </Button>
      <div className="relative aspect-video">
        {isBrowsing ? (
          <>
            <div className="grid h-full grid-cols-3 gap-(--density-gap-12)">
              {Array.from({ length: 6 }, (_, index) => (
                <div key={index} className="rounded-(--radius-card) bg-muted" />
              ))}
            </div>
            <VideoPlayer
              {...VIDEO}
              variant="compact"
              className="absolute end-(--density-12) bottom-(--density-12) w-1/2 shadow-surface-5"
            />
          </>
        ) : (
          <VideoPlayer {...VIDEO} className="w-full" />
        )}
      </div>
    </div>
  )
}
