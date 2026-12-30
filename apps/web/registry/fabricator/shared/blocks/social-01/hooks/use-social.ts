"use client"

import * as React from "react"

import {
  deletePost,
  loadOlderPosts,
  loadSocial,
  saveLibrary,
  savePost,
  sendMessage,
  type SocialData,
  subscribeToPosts,
} from "@/registry/bases/__base__/blocks/social-01/lib/social-api"
import {
  createPost,
  EMPTY_DRAFT,
  getFeed,
  getUnseen,
  mergePosts,
  type SocialDraft,
  type SocialLibrary,
  type SocialPlace,
  type SocialPost,
  type SocialTab,
  type SocialView,
  toggleId,
} from "@/registry/bases/__base__/blocks/social-01/lib/social-model"

export type SocialNotice = (
  message: string,
  action?: { label: string; onSelect: () => void }
) => void

/** What's being written: a post of its own, an answer, or one about another. */
export type SocialTarget = { replyTo?: string; quoteOf?: string }

type Entry = { key: string; view: SocialView }

const HOME: Entry = { key: "home", view: { kind: "home" } }

const NO_DATA: SocialData = {
  meId: "",
  people: [],
  posts: [],
  library: {
    following: [],
    muted: [],
    liked: [],
    reposted: [],
    saved: [],
    votes: {},
    alertsSeenAt: 0,
  },
  alerts: [],
  chats: [],
  trends: [],
}

export const getDraftKey = ({ replyTo, quoteOf }: SocialTarget) =>
  replyTo ? `reply:${replyTo}` : quoteOf ? `quote:${quoteOf}` : "new"

const createId = () =>
  `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`

/**
 * The feed, what the person keeps and where they are.
 *
 * New posts never move the feed: they wait until asked for. Every page notes
 * the line it was left at, so Back returns to it. A change shows at once and
 * is saved behind it; one that can't be saved is put back, and `notify` says
 * so.
 */
export function useSocial({ notify }: { notify: SocialNotice }) {
  const [status, setStatus] = React.useState<"loading" | "ready" | "error">(
    "loading"
  )
  const [data, setData] = React.useState(NO_DATA)
  // Zero until the posts are here, which is never on the server: its clock
  // isn't the person's.
  const [now, setNow] = React.useState(0)
  const [views, setViews] = React.useState<readonly Entry[]>([HOME])
  const [tab, setTab] = React.useState<SocialTab>("for-you")
  const [waiting, setWaiting] = React.useState<readonly SocialPost[]>([])
  const [older, setOlder] = React.useState<{
    page: number
    status: "idle" | "loading" | "error" | "done"
  }>({ page: 0, status: "idle" })
  const [drafts, setDrafts] = React.useState<Record<string, SocialDraft>>({})
  const [composing, setComposing] = React.useState<SocialTarget | null>(null)
  // Alerts after this one are marked new, until you've left them.
  const [newAlertsFrom, setNewAlertsFrom] = React.useState(0)
  // Goes up by one each time the page is asked back to its top.
  const [topRequest, setTopRequest] = React.useState(0)
  const goToTop = () => setTopRequest((current) => current + 1)

  const places = React.useRef(new Map<string, SocialPlace>())
  const saves = React.useRef(0)
  // What the last change left, for one that comes before the next render.
  const library = React.useRef(data.library)

  React.useEffect(() => {
    if (status !== "loading") return
    let isCurrent = true
    loadSocial().then(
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

  React.useEffect(() => {
    if (status !== "ready") return
    return subscribeToPosts((post) => {
      setNow(Date.now())
      setWaiting((current) => mergePosts(current, [post]))
    })
  }, [status])

  const store = (next: SocialLibrary) => {
    library.current = next
    setData((current) => ({ ...current, library: next }))
  }

  /** Only the latest save can be put back. */
  function change(update: (library: SocialLibrary) => SocialLibrary) {
    const before = library.current
    const next = update(before)
    const turn = ++saves.current
    store(next)
    saveLibrary(next).catch(() => {
      if (saves.current !== turn) return
      store(before)
      notify("Couldn’t save that change, so it was put back.")
    })
  }

  function toggle(
    list: "following" | "muted" | "liked" | "reposted" | "saved",
    id: string
  ) {
    change((current) => ({ ...current, [list]: toggleId(current[list], id) }))
  }

  const setPosts = (
    update: (posts: readonly SocialPost[]) => readonly SocialPost[]
  ) => setData((current) => ({ ...current, posts: update(current.posts) }))

  /** Adds a post, and counts it on the one it answers. */
  const putPost = (post: SocialPost) =>
    setPosts((posts) => [
      post,
      ...posts.map((entry) =>
        entry.id === post.replyTo
          ? { ...entry, replies: entry.replies + 1 }
          : entry
      ),
    ])
  const dropPost = (post: SocialPost) =>
    setPosts((posts) =>
      posts
        .filter(({ id }) => id !== post.id)
        .map((entry) =>
          entry.id === post.replyTo
            ? { ...entry, replies: Math.max(0, entry.replies - 1) }
            : entry
        )
    )

  const setDraft = (key: string, draft: SocialDraft) =>
    setDrafts((current) => ({ ...current, [key]: draft }))

  const getPerson = (id: string | undefined) =>
    data.people.find((person) => person.id === id)
  const getPost = (id: string | undefined) =>
    data.posts.find((post) => post.id === id)

  function forget(entries: readonly Entry[]) {
    for (const { key } of entries) places.current.delete(key)
  }

  /**
   * A place from the navigation. Each one is where you left it, and the one
   * you're on goes back to its top.
   */
  function show(view: SocialView) {
    const [root] = views
    if (views.length === 1 && root?.key === view.kind) goToTop()
    forget(views.slice(1))
    setNow(Date.now())
    setComposing(null)
    setViews([{ key: view.kind, view }])
    if (view.kind !== "alerts") return
    setNewAlertsFrom(library.current.alertsSeenAt)
    if (getUnseen(data.alerts, library.current.alertsSeenAt) > 0)
      change((current) => ({ ...current, alertsSeenAt: Date.now() }))
  }

  /** A page on top of this one, with a way back. */
  function open(view: SocialView) {
    setComposing(null)
    if (view.kind === "chat")
      setData((current) => ({
        ...current,
        chats: current.chats.some(({ personId }) => personId === view.id)
          ? current.chats.map((chat) =>
              chat.personId === view.id ? { ...chat, unread: 0 } : chat
            )
          : [{ personId: view.id, unread: 0, messages: [] }, ...current.chats],
      }))
    setViews((current) => [
      ...current,
      { key: `${current.length}:${createId()}`, view },
    ])
  }

  function back() {
    if (views.length < 2) return
    forget(views.slice(-1))
    setViews(views.slice(0, -1))
  }

  /** Posts a draft. One that can't be posted comes back as it was. */
  function post(target: SocialTarget) {
    const key = getDraftKey(target)
    const draft = drafts[key] ?? EMPTY_DRAFT
    const made = createPost(draft, {
      id: createId(),
      authorId: data.meId,
      at: Date.now(),
      ...target,
    })
    const wasComposing = composing !== null
    setNow(Date.now())
    putPost(made)
    setDraft(key, EMPTY_DRAFT)
    setComposing(null)
    savePost(made).then(
      () => {
        // In a page's own field the post shows up right under it.
        if (wasComposing)
          notify(target.replyTo ? "Reply posted" : "Posted", {
            label: "View",
            onSelect: () => open({ kind: "post", id: made.id }),
          })
      },
      () => {
        dropPost(made)
        setDraft(key, draft)
        notify("Couldn’t post that. Your draft is back.")
      }
    )
  }

  function remove(entry: SocialPost) {
    const posts = data.posts
    dropPost(entry)
    deletePost(entry.id).then(
      () =>
        notify("Post deleted", {
          label: "Undo",
          onSelect: () => {
            putPost(entry)
            // Back between the posts it was between.
            setPosts(([first, ...rest]) => {
              if (!first) return rest
              const after = posts
                .slice(posts.findIndex(({ id }) => id === entry.id) + 1)
                .find(({ id }) => rest.some((other) => other.id === id))
              const index = after
                ? rest.findIndex(({ id }) => id === after.id)
                : rest.length
              return [...rest.slice(0, index), first, ...rest.slice(index)]
            })
            savePost(entry).catch(() => {
              dropPost(entry)
              notify("Couldn’t bring that post back.")
            })
          },
        }),
      () => {
        setPosts(() => posts)
        notify("Couldn’t delete that post.")
      }
    )
  }

  function send(personId: string, text: string) {
    const message = { id: createId(), isMine: true, text, at: Date.now() }
    const update = (isSent: boolean) =>
      setData((current) => ({
        ...current,
        chats: current.chats.map((chat) =>
          chat.personId === personId
            ? {
                ...chat,
                messages: isSent
                  ? [...chat.messages, message]
                  : chat.messages.filter(({ id }) => id !== message.id),
              }
            : chat
        ),
      }))
    const key = `chat:${personId}`
    setNow(Date.now())
    update(true)
    setDraft(key, EMPTY_DRAFT)
    sendMessage(personId, message).catch(() => {
      update(false)
      setDraft(key, { ...EMPTY_DRAFT, text })
      notify("Couldn’t send that. Your message is back in the field.")
    })
  }

  function loadOlder() {
    if (older.status === "loading" || older.status === "done") return
    const page = older.page + 1
    setOlder({ page: older.page, status: "loading" })
    loadOlderPosts(page).then(
      (loaded) => {
        if (loaded) setPosts((posts) => [...posts, ...loaded])
        setOlder({ page, status: loaded ? "idle" : "done" })
      },
      () => setOlder({ page: older.page, status: "error" })
    )
  }

  const entry = views.at(-1) ?? HOME
  const feedOptions = { tab, library: data.library, meId: data.meId }

  return {
    status,
    reload: () => setStatus("loading"),
    now,
    ...data,
    me: getPerson(data.meId),
    notify,

    view: entry.view,
    viewKey: entry.key,
    /** The place this page was opened from, which the navigation shows. */
    root: (views[0] ?? HOME).view,
    canGoBack: views.length > 1,
    show,
    open,
    back,
    /** Results follow the words as they're typed. */
    search: (query: string) =>
      setViews((current) => {
        const top = current.at(-1) ?? HOME
        return top.view.kind === "explore"
          ? [
              ...current.slice(0, -1),
              { key: top.key, view: { kind: "explore", query } },
            ]
          : [
              ...current,
              {
                key: `${current.length}:explore`,
                view: { kind: "explore", query },
              },
            ]
      }),
    /** Where each page was left. */
    places: places.current,
    topRequest,

    tab,
    setTab,
    feed: getFeed({ ...feedOptions, posts: data.posts }),
    /** Posts that came in since, held back until they're asked for. */
    waiting: getFeed({ ...feedOptions, posts: waiting }),
    showWaiting: () => {
      setPosts((posts) => mergePosts(posts, waiting))
      setWaiting([])
      goToTop()
    },
    older: older.status,
    loadOlder,

    newAlertsFrom,
    unseen: getUnseen(data.alerts, data.library.alertsSeenAt),
    unread: data.chats.reduce((total, chat) => total + chat.unread, 0),

    getPerson,
    findPerson: (handle: string) =>
      data.people.find(
        (person) => person.handle.toLowerCase() === handle.toLowerCase()
      ),
    getPost,
    toggle,
    mute: (personId: string) => {
      toggle("muted", personId)
      notify(`You won’t see posts from ${getPerson(personId)?.name}`, {
        label: "Undo",
        onSelect: () => toggle("muted", personId),
      })
    },
    vote: (postId: string, optionId: string) =>
      change((current) => ({
        ...current,
        votes: { ...current.votes, [postId]: optionId },
      })),

    getDraft: (key: string) => drafts[key] ?? EMPTY_DRAFT,
    setDraft,
    /** The post being written over the page. */
    composing,
    compose: setComposing,
    post,
    remove,
    send,
  }
}

export type SocialController = ReturnType<typeof useSocial>

export const SocialContext = React.createContext<SocialController | null>(null)

export function useSocialContext() {
  const context = React.useContext(SocialContext)
  if (!context) throw new Error("Use this inside the social app.")
  return context
}
