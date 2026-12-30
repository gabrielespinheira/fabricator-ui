import * as React from "react"
import { createVideoPlayer, type VideoPlayer } from "expo-video"

// Video Player's playbacks that outlive the player showing them. A video that
// moves to another place in the app keeps one expo-video player, held here by
// its id: the Video Player that mounts takes it from the one that had it, and
// the sound never stops. The website moves its `<video>` the same way.

/** How long a playback waits for its next player. */
const VIDEO_PLAYBACK_GRACE = 1500

type VideoPlayback = {
  player: VideoPlayer
  src: string
  /** The caption track on, kept as the video moves. */
  captionIndex?: number
  /** Tells the Video Player that has it that another took it. */
  onTaken: (() => void) | null
  expiry?: ReturnType<typeof setTimeout>
}

const playbacks = new Map<string, VideoPlayback>()

function endVideoPlayback(playback: VideoPlayback) {
  clearTimeout(playback.expiry)
  playback.player.pause()
  // The last player to show it reads it until it has unmounted.
  setTimeout(() => playback.player.release(), 0)
}

function expireVideoPlayback(id: string, playback: VideoPlayback) {
  clearTimeout(playback.expiry)
  playback.expiry = setTimeout(() => {
    if (playbacks.get(id) === playback) playbacks.delete(id)
    endVideoPlayback(playback)
  }, VIDEO_PLAYBACK_GRACE)
}

/** The playback with this id, made on first use and again for a new source. */
function openVideoPlayback(
  id: string,
  src: string,
  setup: (player: VideoPlayer) => void
) {
  const current = playbacks.get(id)
  if (current?.src === src) return current
  if (current) endVideoPlayback(current)
  const playback: VideoPlayback = {
    player: createVideoPlayer(src),
    src,
    onTaken: null,
  }
  setup(playback.player)
  playbacks.set(id, playback)
  // Until a Video Player mounts with it: a render React threw away won't.
  expireVideoPlayback(id, playback)
  return playback
}

function hasVideoPlayback(id: string | undefined, src: string) {
  return id !== undefined && playbacks.get(id)?.src === src
}

/** Holds the playback while mounted, and takes it from the last player. */
function useVideoPlaybackClaim(
  id: string | undefined,
  playback: VideoPlayback | null,
  onTaken: () => void
) {
  const reportTaken = React.useEffectEvent(onTaken)
  React.useLayoutEffect(() => {
    if (!id || !playback) return
    const handleTaken = () => reportTaken()
    clearTimeout(playback.expiry)
    const previous = playback.onTaken
    playback.onTaken = handleTaken
    previous?.()
    return () => {
      if (playback.onTaken !== handleTaken) return
      playback.onTaken = null
      if (playbacks.get(id) === playback) expireVideoPlayback(id, playback)
    }
  }, [id, playback])
}

export {
  hasVideoPlayback,
  openVideoPlayback,
  useVideoPlaybackClaim,
  type VideoPlayback,
}
