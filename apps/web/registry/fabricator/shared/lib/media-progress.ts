import {
  getVideoBufferedEnd,
  getVideoChapterIndex,
  type VideoPlayerChapter,
} from "./video-player-model"

/** The visible clock, remaining time, slider value or active chapter has changed. */
export function updateMediaClock<
  T extends { time: number; duration: number; bufferedEnd: number },
>(
  current: T,
  time: number,
  paused: boolean,
  chapters?: readonly VideoPlayerChapter[],
  media?: Pick<HTMLMediaElement, "buffered">
): T {
  if (current.time === time) return current
  const bufferedEnd =
    media && (time < current.time || time > current.bufferedEnd)
      ? getVideoBufferedEnd(media.buffered, time)
      : current.bufferedEnd
  if (
    bufferedEnd === current.bufferedEnd &&
    !paused &&
    Math.floor(current.time) === Math.floor(time) &&
    Math.round(current.time) === Math.round(time) &&
    (!Number.isFinite(current.duration) ||
      Math.floor(current.duration - current.time) ===
        Math.floor(current.duration - time)) &&
    (!chapters?.length ||
      getVideoChapterIndex(chapters, current.time) ===
        getVideoChapterIndex(chapters, time))
  )
    return current
  return { ...current, time, bufferedEnd }
}

/** Paint the seek track while it is visible. Playback events still run offscreen. */
export function watchMediaProgress(
  media: HTMLMediaElement,
  track: HTMLElement,
  property: string
) {
  let frame = 0
  let visible = true
  let last: number | undefined
  function draw() {
    frame = 0
    if (!visible || document.hidden) return
    if (Number.isFinite(media.duration) && media.duration > 0) {
      const progress = media.currentTime / media.duration
      if (progress !== last) track.style.setProperty(property, String(progress))
      last = progress
    }
    frame = requestAnimationFrame(draw)
  }
  function update() {
    cancelAnimationFrame(frame)
    frame = 0
    if (visible && !document.hidden) frame = requestAnimationFrame(draw)
  }
  const observer = new IntersectionObserver(([entry]) => {
    visible = Boolean(entry?.isIntersecting)
    update()
  })
  observer.observe(track)
  document.addEventListener("visibilitychange", update)
  update()
  return () => {
    visible = false
    observer.disconnect()
    document.removeEventListener("visibilitychange", update)
    cancelAnimationFrame(frame)
  }
}
