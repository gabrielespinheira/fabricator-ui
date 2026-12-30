import {
  CHANNELS,
  createSampleComments,
  createSampleLibrary,
  createSampleVideos,
} from "@/registry/bases/__base__/blocks/video-01/lib/video-data"
import type {
  VideoChannel,
  VideoComment,
  VideoItem,
  VideoLibrary,
} from "@/registry/bases/__base__/blocks/video-01/lib/video-model"

// The one file to replace. It answers like a server would, from the sample in
// lib/video-data: point these functions at yours, and the loading and failed
// states follow. A promise that rejects puts the person's change back.

const wait = (delay: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, delay))

export type VideoData = {
  channels: readonly VideoChannel[]
  videos: readonly VideoItem[]
  library: VideoLibrary
}

/** The channels, what they posted and what the person keeps. */
export async function loadVideos(): Promise<VideoData> {
  await wait(500)
  const now = Date.now()
  return {
    channels: CHANNELS,
    videos: createSampleVideos(now),
    library: createSampleLibrary(now),
  }
}

export async function loadComments(videoId: string): Promise<VideoComment[]> {
  await wait(300)
  return createSampleComments(Date.now()).filter(
    (comment) => comment.videoId === videoId
  )
}

export async function postComment(_comment: VideoComment): Promise<void> {
  await wait(250)
}

export async function deleteComment(_commentId: string): Promise<void> {
  await wait(250)
}

/** The address of a video at a moment, for Share. */
export function getShareLink(videoId: string, seconds: number) {
  const link = `https://example.com/watch?v=${videoId}`
  return seconds >= 1 ? `${link}&t=${Math.floor(seconds)}` : link
}

/** Keeps subscriptions, likes, Watch later and where each video was left. */
export async function saveLibrary(_library: VideoLibrary): Promise<void> {
  await wait(250)
}
