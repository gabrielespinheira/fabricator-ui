"use client"

import * as React from "react"

import { VideoIconButton } from "@/registry/bases/__base__/blocks/video-01/components/video-controls"
import { videoIcons } from "@/registry/bases/__base__/blocks/video-01/components/video-icons"
import { VideoAccount } from "@/registry/bases/__base__/blocks/video-01/components/video-nav"
import { useVideoContext } from "@/registry/bases/__base__/blocks/video-01/hooks/use-video"
import {
  VIDEO_LISTS,
  type VideoView,
} from "@/registry/bases/__base__/blocks/video-01/lib/video-model"
import {
  AppShellHeader,
  AppShellPageTitle,
  useShellShortcut,
} from "@/registry/bases/__base__/ui/app-shell"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/registry/bases/__base__/ui/input-group"
import { Kbd } from "@/registry/bases/__base__/ui/kbd"

const TITLES = {
  home: "Home",
  shorts: "Shorts",
  subscriptions: "Subscriptions",
  library: "You",
  search: "Search",
}

/** A channel's page has its own title, next to its picture. */
function getTitle(view: VideoView) {
  if (view.kind === "channel") return null
  if (view.kind === "list")
    return VIDEO_LISTS.find(({ id }) => id === view.list)?.label
  return TITLES[view.kind]
}

/** Finds as you type. Cleared, it goes back to where you were. */
function VideoSearch({ autoFocus = false }: { autoFocus?: boolean }) {
  const { back, search, view } = useVideoContext()
  const ref = React.useRef<HTMLInputElement>(null)
  const query = view.kind === "search" ? view.query : ""
  useShellShortcut({ id: "video.search", keys: "/", label: "Search" }, () =>
    ref.current?.focus()
  )
  function clear() {
    if (view.kind === "search" && !autoFocus) back()
    else if (query) search("")
    ref.current?.focus()
  }
  return (
    <InputGroup role="search">
      <InputGroupAddon>{videoIcons.search}</InputGroupAddon>
      <InputGroupInput
        ref={ref}
        aria-label="Search videos"
        aria-keyshortcuts="/"
        placeholder="Search"
        autoFocus={autoFocus}
        enterKeyHint="search"
        autoComplete="off"
        value={query}
        onChange={(event) => {
          const next = event.target.value
          if (next || autoFocus) search(next)
          else back()
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape" && query) {
            event.preventDefault()
            clear()
          }
          if (event.key === "Enter") ref.current?.blur()
        }}
      />
      <InputGroupAddon align="inline-end">
        {query ? (
          <InputGroupButton
            size="icon-xs"
            aria-label="Clear search"
            onClick={clear}
          >
            {videoIcons.close}
          </InputGroupButton>
        ) : (
          <Kbd className="max-sm:hidden">/</Kbd>
        )}
      </InputGroupAddon>
    </InputGroup>
  )
}

/** One header over every place, so typing in it never loses its field. */
export function VideoHeader({ isPhone }: { isPhone: boolean }) {
  const { back, canGoBack, minimize, open, view, viewing } = useVideoContext()
  const title = getTitle(view)
  const isWatching = !isPhone && viewing?.place === "page"

  if (isPhone && view.kind === "search")
    return (
      <AppShellHeader trigger="never">
        <VideoIconButton
          label="Back"
          onClick={back}
          className="-ms-(--density-8)"
        >
          {videoIcons.back}
        </VideoIconButton>
        <h1 className="sr-only">Search</h1>
        <VideoSearch autoFocus />
      </AppShellHeader>
    )

  return (
    <AppShellHeader trigger={isPhone ? "never" : "auto"}>
      <div className="flex min-w-0 flex-1 basis-0 items-center gap-(--density-8)">
        {isWatching ? (
          <VideoIconButton
            label="Keep playing in the corner (I)"
            className="-ms-(--density-8)"
            onClick={minimize}
          >
            {videoIcons.minimize}
          </VideoIconButton>
        ) : (
          <>
            {canGoBack && (
              <VideoIconButton
                label="Back"
                className="-ms-(--density-8)"
                onClick={back}
              >
                {videoIcons.back}
              </VideoIconButton>
            )}
            {title && (
              <AppShellPageTitle className="truncate">
                {title}
              </AppShellPageTitle>
            )}
          </>
        )}
      </div>
      {isPhone ? (
        <>
          <VideoIconButton
            label="Search"
            onClick={() => open({ kind: "search", query: "" })}
          >
            {videoIcons.search}
          </VideoIconButton>
          <VideoAccount variant="mark" />
        </>
      ) : (
        <>
          <div className="w-full max-w-104 min-w-0">
            <VideoSearch />
          </div>
          <div className="min-w-0 flex-1 basis-0 max-lg:hidden" />
        </>
      )}
    </AppShellHeader>
  )
}
