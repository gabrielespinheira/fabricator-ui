import { AudioPlayer } from "@/registry/bases/__base__/ui/audio-player"
import { VideoPlayer } from "@/registry/bases/__base__/ui/video-player"

import { mountFixture } from "./mount"

function MediaFeed({ deferred }: { deferred: boolean }) {
  const preload = deferred ? "none" : "metadata"
  const source = (kind: string, index: number) =>
    `${window.__perf.mediaOrigin}/${preload}/${kind}/${index}.mp4`
  return (
    <>
      {Array.from({ length: 20 }, (_, index) => (
        <VideoPlayer
          key={index}
          preload={preload}
          src={source("video", index)}
        />
      ))}
      {Array.from({ length: 50 }, (_, index) => (
        <AudioPlayer
          key={index}
          preload={preload}
          src={source("audio", index)}
        />
      ))}
    </>
  )
}

mountFixture({
  eager: () => <MediaFeed deferred={false} />,
  deferred: () => <MediaFeed deferred />,
})
