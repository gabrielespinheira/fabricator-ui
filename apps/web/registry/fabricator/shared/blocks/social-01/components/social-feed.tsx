"use client"

import * as React from "react"

import { SocialPostRow } from "@/registry/bases/__base__/blocks/social-01/components/social-post"
import { useHeldPlace } from "@/registry/bases/__base__/blocks/social-01/hooks/use-held-place"
import { useSocialContext } from "@/registry/bases/__base__/blocks/social-01/hooks/use-social"
import { type SocialPost } from "@/registry/bases/__base__/blocks/social-01/lib/social-model"
import { useShellShortcut } from "@/registry/bases/__base__/ui/app-shell"
import { Button } from "@/registry/bases/__base__/ui/button"
import { Spinner } from "@/registry/bases/__base__/ui/spinner"

/** The post with the keyboard on it, if there is one. */
const getFocusedPost = () =>
  document.activeElement?.closest<HTMLElement>("[data-post]") ?? null

/**
 * A long list of posts under whatever comes before it. J and K move between
 * them; L likes, R replies and S saves the one you're on.
 */
export function SocialFeed({
  posts,
  placeKey,
  label,
  children,
  empty,
  hasMore = false,
}: {
  posts: readonly SocialPost[]
  /** Names this list, for coming back to where it was left. */
  placeKey: string
  label: string
  /** What comes before the first post, and scrolls with it. */
  children?: React.ReactNode
  /** Said in place of the posts when there are none. */
  empty?: React.ReactNode
  /** Asks for older posts as the end comes near. */
  hasMore?: boolean
}) {
  const { compose, loadOlder, older, toggle } = useSocialContext()
  const { virtualizer, lead, leadRef, listRef } = useHeldPlace(posts, placeKey)
  const rows = virtualizer.getVirtualItems()
  const isNearEnd = hasMore && (rows.at(-1)?.index ?? 0) >= posts.length - 4

  const load = React.useEffectEvent(loadOlder)
  React.useEffect(() => {
    if (isNearEnd && older === "idle") load()
  }, [isNearEnd, older])

  function move(step: 1 | -1) {
    const current = getFocusedPost()
    const list = listRef.current
    if (!list) return
    const drawn = [...list.querySelectorAll<HTMLElement>("[data-post]")]
    const at = current ? drawn.indexOf(current) : -1
    const top =
      list.closest("[data-slot=app-shell-content]")?.getBoundingClientRect()
        .top ?? 0
    // With none chosen, start at the first one on screen.
    const next =
      at < 0
        ? drawn.find((post) => post.getBoundingClientRect().bottom > top + 40)
        : drawn[at + step]
    next?.focus({ preventScroll: true })
    next?.scrollIntoView({ block: "nearest" })
  }
  const act = (run: (id: string) => void) => () => {
    const id = getFocusedPost()?.dataset.post
    if (id) run(id)
  }
  const onPost = { when: () => getFocusedPost() !== null }
  useShellShortcut({ id: "social.next", keys: "j", label: "Next post" }, () =>
    move(1)
  )
  useShellShortcut(
    { id: "social.previous", keys: "k", label: "Previous post" },
    () => move(-1)
  )
  useShellShortcut(
    { id: "social.like", keys: "l", label: "Like", ...onPost },
    act((id) => toggle("liked", id))
  )
  useShellShortcut(
    { id: "social.reply", keys: "r", label: "Reply", ...onPost },
    act((id) => compose({ replyTo: id }))
  )
  useShellShortcut(
    { id: "social.save", keys: "s", label: "Save", ...onPost },
    act((id) => toggle("saved", id))
  )

  const first = rows[0]?.start ?? lead
  return (
    <>
      <div ref={leadRef}>{children}</div>
      <div
        ref={listRef}
        // A feed with nothing in it isn't one.
        role={posts.length > 0 ? "feed" : undefined}
        aria-label={posts.length > 0 ? label : undefined}
        aria-busy={older === "loading"}
        // The feed keeps its own place; the browser's try would add to it.
        className="[overflow-anchor:none]"
        style={{ height: virtualizer.getTotalSize() }}
      >
        <div style={{ paddingTop: first - lead }}>
          {rows.map((row) => {
            const post = posts[row.index]
            return (
              post && (
                <div
                  key={row.key}
                  ref={virtualizer.measureElement}
                  data-index={row.index}
                  className="border-b"
                >
                  <SocialPostRow
                    post={post}
                    aria-posinset={row.index + 1}
                    aria-setsize={hasMore ? -1 : posts.length}
                  />
                </div>
              )
            )
          })}
        </div>
      </div>
      {posts.length === 0 && empty}
      {hasMore && (
        <div className="flex h-24 items-center justify-center gap-(--density-12) type-sm text-muted-foreground">
          {older === "loading" && <Spinner aria-label="Loading older posts" />}
          {older === "error" && (
            <>
              Older posts didn’t load.
              <Button variant="outline" size="sm" onClick={loadOlder}>
                Try again
              </Button>
            </>
          )}
          {older === "done" && "That’s everything. You’re all caught up."}
        </div>
      )}
    </>
  )
}
