"use client"

import * as React from "react"

import { Button } from "@/styles/base-fabricator/ui/button"
import {
  VideoPlayer,
  type VideoPlayerActions,
} from "@/styles/base-fabricator/ui/video-player"

const MOMENTS = [
  { time: 10, label: "0:10", title: "She meets the gatekeeper" },
  { time: 24, label: "0:24", title: "The dragon as a hatchling" },
  { time: 35, label: "0:35", title: "The search begins" },
]

export function VideoPlayerTime() {
  const player = React.useRef<VideoPlayerActions>(null)
  const [time, setTime] = React.useState(0)
  const current = MOMENTS.findLast((moment) => moment.time <= time)
  return (
    <div className="flex w-full max-w-2xl flex-col gap-(--density-gap-16)">
      <VideoPlayer
        actionsRef={player}
        onTimeChange={setTime}
        src="/media/sintel-trailer.mp4"
        poster="/media/sintel-trailer.jpg"
        title="Sintel, trailer"
        className="w-full"
      />
      <ul className="flex flex-col items-start gap-(--density-gap-4)">
        {MOMENTS.map((moment) => (
          <li key={moment.time}>
            <Button
              variant="ghost"
              size="sm"
              aria-current={moment === current ? "time" : undefined}
              className="aria-[current=time]:bg-active"
              onClick={() => {
                player.current?.seek(moment.time)
                player.current?.play()
              }}
            >
              <span className="text-muted-foreground tabular-nums">
                {moment.label}
              </span>
              {moment.title}
            </Button>
          </li>
        ))}
      </ul>
    </div>
  )
}
