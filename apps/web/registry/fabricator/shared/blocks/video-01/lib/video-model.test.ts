import { describe, expect, it } from "bun:test"

import {
  CHANNELS,
  createSampleComments,
  createSampleLibrary,
  createSampleVideos,
} from "@/registry/fabricator/shared/blocks/video-01/lib/video-data"
import {
  ALL_TOPICS,
  formatAgo,
  formatViews,
  getFeed,
  getListVideos,
  getProgress,
  getResumeTime,
  getSubscribed,
  getTopics,
  getUpNext,
  MINIMIZE_DISTANCE,
  recordVisit,
  searchVideos,
  shouldMinimize,
  sortComments,
  splitMoments,
  toggleId,
  type VideoItem,
} from "@/registry/fabricator/shared/blocks/video-01/lib/video-model"

const NOW = Date.UTC(2026, 11, 30, 12)
const videos = createSampleVideos(NOW)
const library = createSampleLibrary(NOW)
const get = (id: string) => videos.find((video) => video.id === id) as VideoItem

describe("going back to a video", () => {
  it("goes on from where it was left", () => {
    expect(getResumeTime(get("sprite-fright"), library.history)).toBe(21)
  })

  it("starts over once it was watched, or was only opened", () => {
    expect(getResumeTime(get("coast-from-orbit"), library.history)).toBe(0)
    expect(
      getResumeTime(get("sintel"), [{ videoId: "sintel", time: 2, at: NOW }])
    ).toBe(0)
  })

  it("keeps one visit a video, the latest first", () => {
    const history = recordVisit(library.history, {
      videoId: "big-buck-bunny",
      time: 20,
      at: NOW,
    })
    expect(history.map(({ videoId }) => videoId)).toEqual([
      "big-buck-bunny",
      "sprite-fright",
      "coast-from-orbit",
    ])
    expect(getProgress(get("big-buck-bunny"), history)).toBe(20 / 32)
  })
})

describe("times in a comment", () => {
  it("makes each one a moment", () => {
    expect(splitMoments("Compare 0:09 with 0:41.", 58)).toEqual([
      { text: "Compare " },
      { text: "0:09", time: 9 },
      { text: " with " },
      { text: "0:41", time: 41 },
      { text: "." },
    ])
    expect(splitMoments("1:02:03", 4000)).toEqual([
      { text: "1:02:03", time: 3723 },
    ])
  })

  it("leaves what isn't a time in this video as text", () => {
    for (const text of ["at 1:10", "a 16:9 frame", "0:75", "12:30:45:10", ""])
      expect(
        splitMoments(text, 58).filter((part) => part.time !== undefined)
      ).toEqual([])
  })

  it("finds one in every sample comment that has one", () => {
    for (const comment of createSampleComments(NOW)) {
      if (!/\d:\d\d/.test(comment.text)) continue
      const { seconds } = get(comment.videoId)
      expect(
        splitMoments(comment.text, seconds).some((part) => part.time)
      ).toBe(true)
    }
  })
})

describe("what to watch", () => {
  it("puts the same channel and topics next, and watched ones last", () => {
    const next = getUpNext(videos, get("llama-drama"), library)
    expect(next[0]?.channelId).toBe("open-cinema")
    expect(next.at(-1)?.id).toBe("coast-from-orbit")
    expect(next.some(({ id }) => id === "llama-drama")).toBe(false)
    expect(next.every(({ kind }) => kind === "video")).toBe(true)
  })

  it("filters the feed by topic and leaves shorts out", () => {
    expect(getTopics(videos)[0]).toBe(ALL_TOPICS)
    expect(getFeed(videos, "Making").map(({ id }) => id)).toEqual([
      "pottery-wheel",
    ])
    expect(getFeed(videos, ALL_TOPICS).every((v) => v.kind === "video")).toBe(
      true
    )
  })

  it("lists what was saved in the order it was saved", () => {
    const ids = (list: "history" | "later" | "liked") =>
      getListVideos(videos, library, list).map(({ id }) => id)
    expect(ids("later")).toEqual(["pottery-wheel", "tears-of-steel"])
    expect(ids("history")[0]).toBe("sprite-fright")
  })

  it("lists subscriptions newest first", () => {
    const [first] = getSubscribed(videos, library)
    expect(first?.id).toBe("mountain-lion-den")
  })
})

describe("search", () => {
  const search = (query: string) =>
    searchVideos(videos, CHANNELS, query).map(({ id }) => id)

  it("needs every word, in the title, the channel or a topic", () => {
    expect(search("kittens")).toEqual(["mountain-lion-den", "kittens-crossing"])
    expect(search("open cinema bunny")).toEqual(["big-buck-bunny"])
    expect(search("bunny zebra")).toEqual([])
    expect(search("  ")).toEqual([])
  })
})

describe("the drag that makes it small", () => {
  it("needs a third of the way, or a flick", () => {
    expect(shouldMinimize(MINIMIZE_DISTANCE / 2, 0)).toBe(true)
    expect(shouldMinimize(40, 0)).toBe(false)
    expect(shouldMinimize(40, 900)).toBe(true)
    expect(shouldMinimize(MINIMIZE_DISTANCE, -500)).toBe(false)
  })
})

describe("words", () => {
  it("counts views and days", () => {
    expect(formatViews(1)).toBe("1 view")
    expect(formatViews(348_900)).toBe("348.9K views")
    expect(formatViews(999_990)).toBe("1M views")
    expect(formatViews(1_284_000)).toBe("1.3M views")
    expect(formatAgo(NOW - 30_000, NOW)).toBe("Just now")
    expect(formatAgo(NOW - 26 * 60 * 60_000, NOW)).toBe("1 day ago")
    expect(formatAgo(NOW - 800 * 24 * 60 * 60_000, NOW)).toBe("2 years ago")
  })

  it("puts yours first in Top comments", () => {
    const comments = createSampleComments(NOW).filter(
      ({ videoId }) => videoId === "llama-drama"
    )
    const mine = {
      ...comments[0]!,
      id: "mine",
      isMine: true,
      likes: 0,
      at: NOW,
    }
    expect(sortComments([...comments, mine], "top")[0]?.id).toBe("mine")
    expect(sortComments(comments, "newest")[0]?.person.name).toBe("Nora Ahmed")
  })

  it("toggles an id at the front", () => {
    expect(toggleId(["a"], "b")).toEqual(["b", "a"])
    expect(toggleId(["b", "a"], "b")).toEqual(["a"])
  })
})

describe("the sample", () => {
  it("credits every clip and keeps chapters inside it", () => {
    for (const video of videos) {
      expect(video.credit?.text).toBeTruthy()
      expect(CHANNELS.some(({ id }) => id === video.channelId)).toBe(true)
      for (const chapter of video.chapters ?? [])
        expect(chapter.start).toBeLessThan(video.seconds)
    }
  })
})
