import * as React from "react"
import { Example, ExampleWrapper } from "@/examples/native/example"
import { View } from "react-native"

import { Button } from "@/registry/native/ui/button"
import { Text } from "@/registry/native/ui/text"
import {
  VideoPlayer,
  type VideoPlayerActions,
} from "@/registry/native/ui/video-player"

const MEDIA = "https://fabricator.sharphaw.com/media"

const TRACKS = [
  {
    src: `${MEDIA}/sintel-trailer.en.vtt`,
    srcLang: "en",
    label: "English",
  },
  {
    src: `${MEDIA}/sintel-trailer.pt.vtt`,
    srcLang: "pt-BR",
    label: "Português",
  },
]

// The player's error state, on request: a source that can't load makes the
// system player log its own warning, so the screen doesn't load it unasked.
function MissingVideo() {
  const [isShown, setIsShown] = React.useState(false)
  if (!isShown) {
    return (
      <Button variant="outline" onPress={() => setIsShown(true)}>
        Load a missing video
      </Button>
    )
  }
  return (
    <VideoPlayer
      src={`${MEDIA}/missing-video.mp4`}
      title="A video that can't load"
      className="w-full"
    />
  )
}

const MOMENTS = [
  { time: 10, title: "0:10 The gatekeeper" },
  { time: 24, title: "0:24 The hatchling" },
  { time: 35, title: "0:35 The search" },
]

// A moment in a list moves the video there, and the list follows it.
function VideoMoments() {
  const player = React.useRef<VideoPlayerActions>(null)
  const [time, setTime] = React.useState(0)
  const current = MOMENTS.filter((moment) => moment.time <= time).at(-1)
  return (
    <>
      <VideoPlayer
        actionsRef={player}
        onTimeChange={setTime}
        src={`${MEDIA}/sintel-trailer.mp4`}
        poster={`${MEDIA}/sintel-trailer.jpg`}
        title="Sintel, trailer"
        className="w-full"
      />
      <View className="flex-row flex-wrap gap-(--density-gap-8)">
        {MOMENTS.map((moment) => (
          <Button
            key={moment.time}
            size="sm"
            variant={moment === current ? "secondary" : "outline"}
            onPress={() => {
              player.current?.seek(moment.time)
              player.current?.play()
            }}
          >
            {moment.title}
          </Button>
        ))}
      </View>
    </>
  )
}

// The same playbackId in both places is what keeps it playing.
function MovingVideo() {
  const [isSmall, setIsSmall] = React.useState(false)
  const video = {
    playbackId: "demo-trailer",
    src: `${MEDIA}/sintel-trailer.mp4`,
    poster: `${MEDIA}/sintel-trailer.jpg`,
    title: "Sintel, trailer",
  }
  return (
    <>
      <Button variant="outline" onPress={() => setIsSmall((value) => !value)}>
        {isSmall ? "Back to the video" : "Browse while it plays"}
      </Button>
      <View className="aspect-video w-full items-end justify-end">
        {isSmall ? (
          <VideoPlayer {...video} variant="compact" className="w-1/2" />
        ) : (
          <VideoPlayer {...video} className="w-full" />
        )}
      </View>
    </>
  )
}

function VideoPlayerExample() {
  const [isPlaying, setIsPlaying] = React.useState(false)
  return (
    <ExampleWrapper fit>
      <Example title="Default, with chapters and captions">
        <VideoPlayer
          src="https://fabricator.sharphaw.com/media/sintel-trailer.mp4"
          poster="https://fabricator.sharphaw.com/media/sintel-trailer.jpg"
          title="Sintel, trailer"
          chapters={[
            { start: 0, title: "The mountains" },
            { start: 10, title: "The gatekeeper" },
            { start: 24, title: "The dragon" },
            { start: 35, title: "The quest" },
            { start: 46, title: "Credits" },
          ]}
          tracks={[
            {
              src: "https://fabricator.sharphaw.com/media/sintel-trailer.en.vtt",
              srcLang: "en",
              label: "English",
            },
            {
              src: "https://fabricator.sharphaw.com/media/sintel-trailer.pt.vtt",
              srcLang: "pt-BR",
              label: "Português",
            },
          ]}
          onPlayingChange={setIsPlaying}
          className="w-full"
        />
        <Text className="text-(length:--density-text-12) text-muted-foreground">
          {isPlaying ? "Playing" : "Paused"} · Sintel © Blender Foundation, CC
          BY 3.0
        </Text>
      </Example>
      <Example title="Captions on from the start">
        <VideoPlayer
          src={`${MEDIA}/sintel-trailer.mp4`}
          poster={`${MEDIA}/sintel-trailer.jpg`}
          title="Sintel, trailer"
          tracks={[{ ...TRACKS[0], default: true }, TRACKS[1]]}
          playbackRates={[0.5, 1, 1.5, 2]}
          className="w-full"
        />
      </Example>
      <Example title="Compact">
        <VideoPlayer
          variant="compact"
          src={`${MEDIA}/sintel-trailer.mp4`}
          poster={`${MEDIA}/sintel-trailer.jpg`}
          title="Sintel, trailer"
          className="w-full"
        />
      </Example>
      <Example title="Autoplay, muted and looping">
        <VideoPlayer
          variant="compact"
          src={`${MEDIA}/sintel-trailer.mp4`}
          title="Sintel, trailer"
          autoPlay
          muted
          loop
          className="w-full"
        />
      </Example>
      <Example title="Jump to a moment">
        <VideoMoments />
      </Example>
      <Example title="Keep playing in another place">
        <MovingVideo />
      </Example>
      <Example title="A video that can't load">
        <MissingVideo />
      </Example>
    </ExampleWrapper>
  )
}

export { VideoPlayerExample }
