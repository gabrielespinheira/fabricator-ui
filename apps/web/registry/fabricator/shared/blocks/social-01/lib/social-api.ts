import {
  createArrivingPost,
  createOlderPosts,
  createSampleAlerts,
  createSampleChats,
  createSampleLibrary,
  createSamplePosts,
  ME,
  PEOPLE,
  TRENDS,
} from "@/registry/bases/__base__/blocks/social-01/lib/social-data"
import type {
  SocialAlert,
  SocialChat,
  SocialLibrary,
  SocialMessage,
  SocialPerson,
  SocialPost,
  SocialTrend,
} from "@/registry/bases/__base__/blocks/social-01/lib/social-model"

// The one file to replace. It answers like a server would, from the sample in
// lib/social-data: point these functions at yours, and the loading and failed
// states follow. A promise that rejects puts the person's change back.

const wait = (delay: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, delay))

export type SocialData = {
  meId: string
  people: readonly SocialPerson[]
  /** The feed's order, with replies among them. */
  posts: readonly SocialPost[]
  library: SocialLibrary
  alerts: readonly SocialAlert[]
  chats: readonly SocialChat[]
  trends: readonly SocialTrend[]
}

export async function loadSocial(): Promise<SocialData> {
  await wait(500)
  const now = Date.now()
  return {
    meId: ME.id,
    people: PEOPLE,
    posts: createSamplePosts(now),
    library: createSampleLibrary(now),
    alerts: createSampleAlerts(now),
    chats: createSampleChats(now),
    trends: TRENDS,
  }
}

/** How many pages of older posts the sample has. */
const PAGES = 12

/** Older posts for the feed's end. `null` once there are no more. */
export async function loadOlderPosts(
  page: number
): Promise<SocialPost[] | null> {
  await wait(600)
  return page > PAGES ? null : createOlderPosts(Date.now(), page)
}

/** Calls back with each post somebody else writes. Returns how to stop. */
export function subscribeToPosts(onPost: (post: SocialPost) => void) {
  let index = 0
  const timer = setInterval(() => {
    const post = createArrivingPost(Date.now(), index++)
    if (post) onPost(post)
    else clearInterval(timer)
  }, 5_000)
  return () => clearInterval(timer)
}

/** Files are `blob:` addresses until your server has them. */
export async function savePost(_post: SocialPost): Promise<void> {
  await wait(400)
}

export async function deletePost(_postId: string): Promise<void> {
  await wait(250)
}

/** Keeps who's followed, likes, reposts, saves, votes and seen alerts. */
export async function saveLibrary(_library: SocialLibrary): Promise<void> {
  await wait(250)
}

export async function sendMessage(
  _personId: string,
  _message: SocialMessage
): Promise<void> {
  await wait(250)
}

/** A post's address, for Share. */
export const getPostLink = (postId: string) =>
  `https://example.com/posts/${postId}`
