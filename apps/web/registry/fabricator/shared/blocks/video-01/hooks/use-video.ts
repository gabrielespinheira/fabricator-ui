"use client"

import * as React from "react"

import {
  loadVideos,
  saveLibrary,
  type VideoData,
} from "@/registry/bases/__base__/blocks/video-01/lib/video-api"
import {
  getProgress,
  getResumeTime,
  getUpNext,
  recordVisit,
  toggleId,
  type VideoItem,
  type VideoLibrary,
  type VideoListId,
  type VideoView,
  type VideoViewing,
} from "@/registry/bases/__base__/blocks/video-01/lib/video-model"

/** What a player answers to, on the web and in React Native. */
type VideoRemote = {
  play: () => void
  pause: () => void
  seek: (seconds: number) => void
  getTime: () => number
}

/** How often a playing video's place is saved, in seconds. */
const SAVE_EVERY = 10

const NO_DATA: VideoData = {
  channels: [],
  videos: [],
  library: {
    subscriptions: [],
    liked: [],
    later: [],
    likedComments: [],
    history: [],
  },
}

/**
 * The videos, what the person keeps, where they are and what's playing.
 *
 * A video that's open is on its page or small, and moving between the two
 * never stops it: both players share a `playbackId`. A change shows at once
 * and is saved behind it; one that can't be saved is put back, and
 * `onSaveError` says so.
 */
export function useVideo({
  onSaveError,
  onBeforeMove,
}: {
  onSaveError: () => void
  /** The open video is about to go to its page or the corner. */
  onBeforeMove?: () => void
}) {
  const [status, setStatus] = React.useState<"loading" | "ready" | "error">(
    "loading"
  )
  const [data, setData] = React.useState(NO_DATA)
  // Zero until the videos are here, which is never on the server: its clock
  // isn't the person's.
  const [now, setNow] = React.useState(0)
  const [views, setViews] = React.useState<readonly VideoView[]>([
    { kind: "home" },
  ])
  const [viewing, setViewing] = React.useState<VideoViewing | null>(null)
  const [isPlaying, setPlaying] = React.useState(false)
  const [playsNext, setPlaysNext] = React.useState(false)

  const playerRef = React.useRef<VideoRemote>(null)
  const time = React.useRef(0)
  const savedTime = React.useRef(0)
  const saves = React.useRef(0)
  // What the last change left, for one that comes before the next render.
  const library = React.useRef(data.library)

  React.useEffect(() => {
    if (status !== "loading") return
    let isCurrent = true
    loadVideos().then(
      (loaded) => {
        if (!isCurrent) return
        library.current = loaded.library
        setData(loaded)
        setNow(Date.now())
        setStatus("ready")
      },
      () => {
        if (isCurrent) setStatus("error")
      }
    )
    return () => {
      isCurrent = false
    }
  }, [status])

  const store = (next: VideoLibrary) => {
    library.current = next
    setData((current) => ({ ...current, library: next }))
  }

  /** Only the latest save can be put back. */
  function change(update: (library: VideoLibrary) => VideoLibrary) {
    const before = library.current
    const next = update(before)
    const turn = ++saves.current
    store(next)
    saveLibrary(next).catch(() => {
      if (saves.current !== turn) return
      store(before)
      onSaveError()
    })
  }

  const getVideo = (id: string | undefined) =>
    data.videos.find((video) => video.id === id)
  const video = getVideo(viewing?.videoId)

  /** Keeps where the open video is, for its bar and for coming back to it. */
  function keepPlace() {
    if (!viewing) return
    savedTime.current = time.current
    change((current) => ({
      ...current,
      history: recordVisit(current.history, {
        videoId: viewing.videoId,
        time: time.current,
        at: Date.now(),
      }),
    }))
  }

  function moveTo(place: VideoViewing["place"]) {
    if (!viewing || viewing.place === place) return
    onBeforeMove?.()
    setViewing({ ...viewing, place })
  }
  const minimize = () => moveTo("mini")
  const expand = () => moveTo("page")

  function close() {
    keepPlace()
    setViewing(null)
    setPlaying(false)
  }

  /** A place from the navigation. What's playing goes on, small. */
  function show(view: VideoView) {
    setNow(Date.now())
    if (view.kind === "shorts") close()
    else minimize()
    setViews([view])
  }

  /** A place on top of this one, with a way back. */
  function open(view: VideoView) {
    minimize()
    setViews((current) => [...current, view])
  }

  /** Opens a video on its page, or a short among the shorts. */
  function watch(next: VideoItem, at?: number) {
    if (next.kind === "short") {
      show({ kind: "shorts", id: next.id })
      return
    }
    if (viewing?.videoId === next.id) {
      expand()
      if (at !== undefined) playerRef.current?.seek(at)
      return
    }
    keepPlace()
    if (viewing?.place === "mini") onBeforeMove?.()
    const startAt = at ?? getResumeTime(next, library.current.history)
    time.current = startAt
    setViewing({ videoId: next.id, place: "page", startAt })
  }

  const upNext = video ? getUpNext(data.videos, video, data.library) : []

  function toggle(
    list: "subscriptions" | "liked" | "later" | "likedComments",
    id: string
  ) {
    change((current) => ({ ...current, [list]: toggleId(current[list], id) }))
  }

  return {
    status,
    reload: () => setStatus("loading"),
    now,
    ...data,

    view: views.at(-1) ?? { kind: "home" as const },
    canGoBack: views.length > 1,
    show,
    open,
    back: () =>
      setViews((current) =>
        current.length > 1 ? current.slice(0, -1) : current
      ),
    /** Results follow the words as they're typed. */
    search: (query: string) => {
      minimize()
      setViews((current) => [
        ...(current.at(-1)?.kind === "search" ? current.slice(0, -1) : current),
        { kind: "search", query },
      ])
    },

    /** The open video, and where it is. */
    video,
    viewing,
    isPlaying,
    upNext,
    playsNext,
    setPlaysNext,
    watch,
    minimize,
    expand,
    close,
    togglePlay: () =>
      isPlaying ? playerRef.current?.pause() : playerRef.current?.play(),
    /** Plays from a moment, such as one in a comment. */
    playFrom: (seconds: number) => {
      playerRef.current?.seek(seconds)
      playerRef.current?.play()
    },
    getTime: () => time.current,

    getVideo,
    getChannel: (id: string) =>
      data.channels.find((channel) => channel.id === id),
    getProgress: (entry: VideoItem) => getProgress(entry, data.library.history),
    toggle,
    /** Takes a video out of a list, or empties it. Returns how to undo it. */
    takeOut: (list: VideoListId, videoId: string | "all") => {
      const before = library.current[list]
      change((current) =>
        list === "history"
          ? {
              ...current,
              history: current.history.filter(
                (visit) => videoId !== "all" && visit.videoId !== videoId
              ),
            }
          : {
              ...current,
              [list]: current[list].filter(
                (id) => videoId !== "all" && id !== videoId
              ),
            }
      )
      return () => change((current) => ({ ...current, [list]: before }))
    },

    /** For either player: they hold the same video. */
    player: {
      playbackId: "watch",
      actionsRef: playerRef,
      autoPlay: true,
      defaultTime: viewing?.startAt,
      onPlayingChange: (next: boolean) => {
        setPlaying(next)
        if (!next) keepPlace()
      },
      onTimeChange: (seconds: number) => {
        time.current = seconds
        if (Math.abs(seconds - savedTime.current) >= SAVE_EVERY) keepPlace()
      },
      onEnded: () => {
        const [next] = upNext
        if (!playsNext || !next || !viewing) return
        keepPlace()
        time.current = 0
        setViewing({ ...viewing, videoId: next.id, startAt: 0 })
      },
    },
  }
}

export type VideoController = ReturnType<typeof useVideo>

export const VideoContext = React.createContext<VideoController | null>(null)

export function useVideoContext() {
  const context = React.useContext(VideoContext)
  if (!context) throw new Error("Use this inside the video app.")
  return context
}
