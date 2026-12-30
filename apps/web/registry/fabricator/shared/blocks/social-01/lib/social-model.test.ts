import { describe, expect, test } from "bun:test"

import {
  canPost,
  createPost,
  EMPTY_DRAFT,
  formatAgo,
  formatCount,
  formatPeople,
  formatPollEnd,
  getFeed,
  getPlace,
  getPlaceOffset,
  getPollResult,
  getProfilePosts,
  getRemaining,
  getThread,
  mergePosts,
  POST_LENGTH,
  searchSocial,
  type SocialPerson,
  type SocialPost,
  splitPostText,
} from "@/registry/fabricator/shared/blocks/social-01/lib/social-model"

const NOW = Date.UTC(2026, 11, 30, 12)
const HOUR = 3_600_000

const post = (id: string, over: Partial<SocialPost> = {}): SocialPost => ({
  id,
  authorId: "maya",
  at: NOW - HOUR,
  text: id,
  replies: 0,
  reposts: 0,
  likes: 0,
  views: 0,
  ...over,
})

describe("the feed holds its place", () => {
  // Three posts under a 100 px lead: 0–200, 200–500, 500–600.
  const rows = [
    { key: "a", start: 0, size: 200 },
    { key: "b", start: 200, size: 300 },
    { key: "c", start: 500, size: 100 },
  ]

  test("notes the post at the top and how far into it", () => {
    expect(getPlace(rows, 350, 100)).toMatchObject({
      postId: "b",
      offset: 50,
    })
    // On a post's very edge, the one that's still showing counts.
    expect(getPlace(rows, 300, 100)).toMatchObject({ postId: "b", offset: 0 })
  })

  test("comes back to the same line", () => {
    for (const top of [0, 40, 100, 101, 299, 300, 350, 640])
      expect(
        getPlaceOffset(getPlace(rows, top, 100), ["a", "b", "c"], 150)
      ).toBe(top)
  })

  test("holds the line when posts came in above it", () => {
    const place = getPlace(rows, 350, 100)
    // The new one was never drawn, so its height is a guess.
    expect(getPlaceOffset(place, ["new", "a", "b", "c"], 150)).toBe(500)
  })

  test("holds the line when a post above it is gone", () => {
    const place = getPlace(rows, 350, 100)
    expect(getPlaceOffset(place, ["b", "c"], 150)).toBe(150)
  })

  test("starts over when the post it held is gone", () => {
    expect(getPlaceOffset(getPlace(rows, 350, 100), ["a", "c"], 150)).toBe(0)
  })

  test("puts what waited on top, newest first and once", () => {
    const shown = [post("a"), post("b")]
    const waiting = [
      post("old", { at: NOW - 20 }),
      post("new", { at: NOW - 10 }),
      post("a"),
    ]
    expect(mergePosts(shown, waiting).map(({ id }) => id)).toEqual([
      "new",
      "old",
      "a",
      "b",
    ])
  })
})

describe("what's in a feed", () => {
  const posts = [
    post("mine", { authorId: "me", at: NOW - 3 * HOUR }),
    post("tom", { authorId: "tom", at: NOW }),
    post("maya", { at: NOW - HOUR }),
    post("reply", { replyTo: "maya" }),
  ]
  const ids = (list: readonly SocialPost[]) => list.map(({ id }) => id)

  test("For you keeps its order and leaves out replies and muted people", () => {
    expect(
      ids(
        getFeed({
          posts,
          tab: "for-you",
          library: { following: [], muted: ["tom"] },
          meId: "me",
        })
      )
    ).toEqual(["mine", "maya"])
  })

  test("Following is only people you follow and you, newest first", () => {
    expect(
      ids(
        getFeed({
          posts,
          tab: "following",
          library: { following: ["maya"], muted: [] },
          meId: "me",
        })
      )
    ).toEqual(["maya", "mine"])
  })

  test("a thread has what it answers above and its replies below", () => {
    const thread = [
      post("root"),
      post("middle", { replyTo: "root" }),
      post("open", { replyTo: "middle" }),
      post("quiet", { replyTo: "open", likes: 1 }),
      post("loud", { replyTo: "open", likes: 9 }),
    ]
    const { above, replies } = getThread(thread, "open")
    expect(ids(above)).toEqual(["root", "middle"])
    expect(ids(replies)).toEqual(["loud", "quiet"])
    expect(getThread(thread, "gone").post).toBeUndefined()
  })

  test("a profile splits posts, replies and media", () => {
    const media = [
      {
        id: "m",
        kind: "image" as const,
        src: "a.jpg",
        alt: "",
        width: 1,
        height: 1,
      },
    ]
    const list = [post("a"), post("b", { replyTo: "a" }), post("c", { media })]
    expect(ids(getProfilePosts(list, "maya", "posts"))).toEqual(["a", "c"])
    expect(ids(getProfilePosts(list, "maya", "replies"))).toEqual(["b"])
    expect(ids(getProfilePosts(list, "maya", "media"))).toEqual(["c"])
  })
})

describe("finding", () => {
  const people = [
    { id: "maya", name: "Maya Chen", handle: "maya", about: "Design" },
    { id: "joao", name: "João Reis", handle: "joao", about: "Trains" },
  ].map((person) => ({ ...person, followers: 0, following: 0 }))
  const posts = [
    post("one", { text: "Ready for #launch!" }),
    post("two", { text: "The launch is on", likes: 4 }),
    post("three", { text: "#launchpad", authorId: "joao" }),
  ]
  const find = (query: string) => {
    const found = searchSocial(
      { posts, people: people as SocialPerson[] },
      query
    )
    return [found.people.map(({ id }) => id), found.posts.map(({ id }) => id)]
  }

  test("a tag finds that tag and no longer one", () => {
    expect(find("#launch")).toEqual([[], ["one"]])
  })
  test("words match text, names and handles without accents", () => {
    expect(find("launch")[1]).toEqual(["two", "one", "three"])
    expect(find("joao")).toEqual([["joao"], ["three"]])
    expect(find("@maya ready")).toEqual([[], ["one"]])
    expect(find("  ")).toEqual([[], []])
  })
})

describe("a post's words", () => {
  test("sets tags, mentions and links apart", () => {
    expect(
      splitPostText("Hi @maya, #launch notes: https://acme.com/a#b. Done")
    ).toEqual([
      { kind: "text", text: "Hi " },
      { kind: "mention", text: "@maya" },
      { kind: "text", text: ", " },
      { kind: "tag", text: "#launch" },
      { kind: "text", text: " notes: " },
      { kind: "link", text: "https://acme.com/a#b" },
      { kind: "text", text: ". Done" },
    ])
  })
  test("leaves addresses alone", () => {
    expect(splitPostText("ada@acme.com")).toEqual([
      { kind: "text", text: "ada@acme.com" },
    ])
  })
  test("counts an emoji as one character", () => {
    expect(getRemaining("👩‍🚀")).toBe(POST_LENGTH - 1)
  })
})

describe("writing", () => {
  const draft = (over: Partial<typeof EMPTY_DRAFT>) => ({
    ...EMPTY_DRAFT,
    ...over,
  })

  test("needs words or a picture, and no more than fit", () => {
    expect(canPost(EMPTY_DRAFT)).toBe(false)
    expect(canPost(draft({ text: "  \n" }))).toBe(false)
    expect(canPost(draft({ text: "Hi" }))).toBe(true)
    expect(canPost(draft({ text: "a".repeat(POST_LENGTH + 1) }))).toBe(false)
  })

  test("a poll needs a question and two different answers", () => {
    const poll = (options: string[]) => ({ options, days: 1 })
    expect(canPost(draft({ poll: poll(["A", "B"]) }))).toBe(false)
    expect(canPost(draft({ text: "?", poll: poll(["A", " "]) }))).toBe(false)
    expect(canPost(draft({ text: "?", poll: poll(["A", "A "]) }))).toBe(false)
    expect(canPost(draft({ text: "?", poll: poll(["A", "B", ""]) }))).toBe(true)
  })

  test("a posted poll drops its empty answers and starts at zero", () => {
    const made = createPost(
      draft({ text: " Which? ", poll: { options: ["A", "", "B"], days: 2 } }),
      { id: "p", authorId: "me", at: NOW }
    )
    expect(made.text).toBe("Which?")
    expect(made.poll?.options.map(({ label }) => label)).toEqual(["A", "B"])
    expect(made.poll?.endsAt).toBe(NOW + 48 * HOUR)
  })
})

describe("polls", () => {
  const poll = {
    endsAt: NOW + HOUR,
    options: [
      { id: "a", label: "A", votes: 1 },
      { id: "b", label: "B", votes: 2 },
    ],
  }

  test("your vote counts, once, and closes the choice", () => {
    expect(getPollResult(poll, undefined, NOW)).toMatchObject({
      canVote: true,
      total: 3,
    })
    const voted = getPollResult(poll, "a", NOW)
    expect(voted).toMatchObject({ canVote: false, isOpen: true, total: 4 })
    expect(voted.options.map(({ share }) => share)).toEqual([50, 50])
    expect(voted.options.every(({ isLeading }) => isLeading)).toBe(true)
  })

  test("an empty or finished poll", () => {
    const empty = {
      endsAt: NOW - 1,
      options: [{ id: "a", label: "A", votes: 0 }],
    }
    expect(getPollResult(empty, undefined, NOW)).toMatchObject({
      canVote: false,
      total: 0,
      options: [{ share: 0, isLeading: false }],
    })
    expect(formatPollEnd(empty.endsAt, NOW)).toBe("Final results")
    expect(formatPollEnd(NOW + 26 * HOUR, NOW)).toBe("1 day left")
  })
})

test("numbers, ages and names are short", () => {
  expect([0, 999, 1_000, 1_284, 48_200, 999_999, 1_340_000].map(formatCount)) //
    .toEqual(["0", "999", "1K", "1.2K", "48K", "999K", "1.3M"])
  expect(formatAgo(NOW - 30_000, NOW)).toBe("now")
  expect(formatAgo(NOW - 2 * HOUR, NOW)).toBe("2h")
  expect(formatAgo(NOW - 73 * HOUR, NOW)).toBe("3d")
  expect(formatAgo(Date.UTC(2025, 5, 4, 12), NOW)).toBe("Jun 4, 2025")
  expect(formatPeople(["Maya"], 0)).toBe("Maya")
  expect(formatPeople(["Maya", "Tom"], 0)).toBe("Maya and Tom")
  expect(formatPeople(["Maya", "Tom"], 10)).toBe("Maya and 11 others")
})
