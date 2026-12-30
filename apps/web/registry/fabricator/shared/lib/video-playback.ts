// Video Player's playbacks that outlive the player showing them. A video that
// moves to another place in the app keeps one `<video>` element, held here by
// its id: the player that mounts takes it from the one that had it, and a
// browser goes on playing an element that is back in the page before the task
// ends. When the next player mounts later than that, as after a route change,
// the video goes on from the same moment.

/** How long a playback waits for its next player. */
const VIDEO_PLAYBACK_GRACE = 1500

type VideoPlayback = {
  video: HTMLVideoElement
  /** The caption track on, kept as the video moves. */
  captionIndex?: number
  /** Tells the player that has it that another took it. */
  onTaken: (() => void) | null
  wasPlaying: boolean
  expiry?: ReturnType<typeof setTimeout>
}

const playbacks = new Map<string, VideoPlayback>()

/** Puts the playback's video in `host`, and takes it from the last player. */
function claimVideoPlayback(id: string, host: Element, onTaken: () => void) {
  let playback = playbacks.get(id)
  if (!playback) {
    const video = document.createElement("video")
    video.playsInline = true
    playback = { video, onTaken: null, wasPlaying: false }
    playbacks.set(id, playback)
  }
  clearTimeout(playback.expiry)
  const { video } = playback
  const shouldPlay = playback.wasPlaying || !video.paused
  const previous = playback.onTaken
  playback.onTaken = onTaken
  playback.wasPlaying = false
  host.append(video)
  previous?.()
  if (shouldPlay && video.paused) video.play().catch(() => undefined)
  return playback
}

/** Leaves the playback for the next player, or ends it when none comes. */
function releaseVideoPlayback(id: string, onTaken: () => void) {
  const playback = playbacks.get(id)
  if (playback?.onTaken !== onTaken) return
  const { video } = playback
  playback.onTaken = null
  playback.wasPlaying = !video.paused && !video.ended
  playback.expiry = setTimeout(() => {
    playbacks.delete(id)
    video.pause()
    video.removeAttribute("src")
    video.load()
    video.remove()
  }, VIDEO_PLAYBACK_GRACE)
}

export { claimVideoPlayback, releaseVideoPlayback, type VideoPlayback }
