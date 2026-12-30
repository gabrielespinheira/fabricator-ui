"use client"

import { cn } from "cn"

import { notifyVideo } from "@/registry/bases/__base__/blocks/video-01/components/video-controls"
import { VideoHeader } from "@/registry/bases/__base__/blocks/video-01/components/video-header"
import { VideoHome } from "@/registry/bases/__base__/blocks/video-01/components/video-home"
import {
  VideoChannelView,
  VideoLibraryView,
  VideoListView,
  VideoSearchView,
  VideoSubscriptions,
} from "@/registry/bases/__base__/blocks/video-01/components/video-lists"
import { VideoMiniPlayer } from "@/registry/bases/__base__/blocks/video-01/components/video-mini"
import {
  VideoSidebar,
  VideoTabs,
} from "@/registry/bases/__base__/blocks/video-01/components/video-nav"
import { VideoShorts } from "@/registry/bases/__base__/blocks/video-01/components/video-shorts"
import { VideoSkeleton } from "@/registry/bases/__base__/blocks/video-01/components/video-skeleton"
import { VideoWatch } from "@/registry/bases/__base__/blocks/video-01/components/video-watch"
import {
  useVideo,
  useVideoContext,
  VideoContext,
} from "@/registry/bases/__base__/blocks/video-01/hooks/use-video"
import { markVideoDeparture } from "@/registry/bases/__base__/blocks/video-01/hooks/use-video-travel"
import {
  AppShell,
  AppShellContent,
  AppShellMain,
  useAppShell,
  useShellShortcut,
} from "@/registry/bases/__base__/ui/app-shell"
import { Button } from "@/registry/bases/__base__/ui/button"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/registry/bases/__base__/ui/empty"

// A video keeps playing while you look for the next one. It opens on its own
// page; making it small puts it in the corner, or over a phone's tabs, without
// missing a frame. On a phone, pulling the picture down does the same.
//
// The page sits over the list it came from, which stays where it was scrolled.

function VideoBrowse({ isPhone }: { isPhone: boolean }) {
  const { getChannel, reload, status, view } = useVideoContext()
  if (status === "loading") return <VideoSkeleton />
  if (status === "error")
    return (
      <Empty className="min-h-full">
        <EmptyHeader>
          <EmptyTitle>The videos didn’t load</EmptyTitle>
          <EmptyDescription>
            Check your connection. Your lists and history are safe.
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button variant="outline" onClick={reload}>
            Try again
          </Button>
        </EmptyContent>
      </Empty>
    )
  switch (view.kind) {
    case "subscriptions":
      return <VideoSubscriptions isPhone={isPhone} />
    case "library":
      return <VideoLibraryView />
    case "list":
      return <VideoListView list={view.list} />
    case "search":
      return <VideoSearchView query={view.query} />
    case "channel": {
      const channel = getChannel(view.id)
      return channel ? <VideoChannelView channel={channel} /> : null
    }
    default:
      return <VideoHome isPhone={isPhone} />
  }
}

/** One page's scroll per place: a new one starts at its top. */
function toKey(view: ReturnType<typeof useVideoContext>["view"]) {
  if (view.kind === "channel") return view.id
  if (view.kind === "list") return view.list
  return view.kind
}

function Videos() {
  const { size } = useAppShell()
  const isPhone = size === "phone"
  const { expand, minimize, status, togglePlay, video, view, viewing } =
    useVideoContext()
  const isWatching = viewing?.place === "page"
  const isShorts = view.kind === "shorts" && status === "ready"

  useShellShortcut(
    {
      id: "video.mini",
      keys: "i",
      label: "Mini player",
      enabled: viewing !== null,
    },
    () => (isWatching ? minimize() : expand())
  )
  useShellShortcut(
    {
      id: "video.play",
      keys: "k",
      label: "Play or pause",
      enabled: viewing !== null,
      // The player has its own keys while it has focus.
      when: (event) => !event.defaultPrevented,
    },
    togglePlay
  )

  return (
    <>
      {!isPhone && <VideoSidebar />}
      <AppShellMain>
        {!(isPhone && isShorts) && (
          <div inert={isPhone && isWatching}>
            <VideoHeader isPhone={isPhone} />
          </div>
        )}
        <div className="relative flex min-h-0 flex-1 flex-col">
          <div inert={isWatching} className="flex min-h-0 flex-1 flex-col">
            {isShorts ? (
              <VideoShorts
                startId={view.kind === "shorts" ? view.id : undefined}
                isPhone={isPhone}
              />
            ) : (
              <AppShellContent key={toKey(view)} size="lg">
                <VideoBrowse isPhone={isPhone} />
              </AppShellContent>
            )}
          </div>
          {!isPhone && isWatching && video && (
            <VideoWatch video={video} isPhone={false} />
          )}
          {!isPhone && viewing?.place === "mini" && <VideoMiniPlayer />}
        </div>
        {isPhone && isWatching && video && <VideoWatch video={video} isPhone />}
      </AppShellMain>
      {isPhone && <VideoTabs />}
    </>
  )
}

export default function VideoPage() {
  const video = useVideo({
    onSaveError: () =>
      notifyVideo("Couldn’t save that change, so it was put back."),
    onBeforeMove: markVideoDeparture,
  })
  return (
    // Outside the shell, which draws the phone's bar and what's in it.
    <VideoContext value={video}>
      <AppShell
        storageKey="video-01"
        // A short runs to the screen's edge, so nothing fades out over it.
        className={cn(
          video.view.kind === "shorts" &&
            "[&_[data-slot=app-shell-bottom-nav-fade]]:hidden",
          // The bar is there at once for the video on its way to it, which
          // would fade in with it.
          video.viewing?.place === "mini" &&
            "[&_[data-slot=app-shell-bottom-nav]]:transition-none"
        )}
      >
        <Videos />
      </AppShell>
    </VideoContext>
  )
}
