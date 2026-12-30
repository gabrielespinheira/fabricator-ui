// A video keeps playing while you look for the next one. It opens on its own
// page; making it small puts it over a phone's tabs, or in a tablet's corner,
// without missing a frame. On a phone, pulling the picture down does the same.
//
// The page sits over the list it came from, which stays where it was scrolled.
// Android's back button makes the video small first. Toasts report what
// happened: mount your Toaster once, beside the app's portal host.

import * as React from "react"
import { cn } from "cn"
import { BackHandler, Keyboard, View } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"

import {
  useVideo,
  useVideoContext,
  VideoContext,
} from "@/registry/bases/__base__/blocks/video-01/hooks/use-video"
import { notifyVideo } from "@/registry/native/blocks/video-01/components/video-controls"
import { VideoHeader } from "@/registry/native/blocks/video-01/components/video-header"
import { VideoHome } from "@/registry/native/blocks/video-01/components/video-home"
import {
  VideoChannelView,
  VideoLibraryView,
  VideoListView,
  VideoSearchView,
  VideoSubscriptions,
} from "@/registry/native/blocks/video-01/components/video-lists"
import { VideoMiniPlayer } from "@/registry/native/blocks/video-01/components/video-mini"
import {
  VideoSidebar,
  VideoTabs,
} from "@/registry/native/blocks/video-01/components/video-nav"
import { VideoShorts } from "@/registry/native/blocks/video-01/components/video-shorts"
import { VideoSkeleton } from "@/registry/native/blocks/video-01/components/video-skeleton"
import { markVideoDeparture } from "@/registry/native/blocks/video-01/components/video-travel"
import { VideoWatch } from "@/registry/native/blocks/video-01/components/video-watch"
import {
  AppShell,
  AppShellContent,
  AppShellMain,
  useAppShell,
} from "@/registry/native/ui/app-shell"
import { Button } from "@/registry/native/ui/button"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/registry/native/ui/empty"

/** Android's back button steps back inside the block while `onBack` is set. */
function useBackStep(onBack: (() => void) | undefined) {
  const latest = React.useRef(onBack)
  React.useEffect(() => {
    latest.current = onBack
  })
  const isActive = onBack !== undefined
  // Registered once per stretch, so a sheet opened meanwhile, whose own
  // listener is newer, still closes first.
  React.useEffect(() => {
    if (!isActive) return
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        latest.current?.()
        return true
      }
    )
    return () => subscription.remove()
  }, [isActive])
}

function VideoBrowse({ isPhone }: { isPhone: boolean }) {
  const { getChannel, reload, status, view } = useVideoContext()
  if (status === "loading") return <VideoSkeleton isPhone={isPhone} />
  if (status === "error")
    return (
      <Empty className="py-(--density-48)">
        <EmptyHeader>
          <EmptyTitle>The videos didn’t load</EmptyTitle>
          <EmptyDescription>
            Check your connection. Your lists and history are safe.
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button variant="outline" onPress={reload}>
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
      return <VideoListView list={view.list} isPhone={isPhone} />
    case "search":
      return <VideoSearchView query={view.query} isPhone={isPhone} />
    case "channel": {
      const channel = getChannel(view.id)
      return channel ? (
        <VideoChannelView channel={channel} isPhone={isPhone} />
      ) : null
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
  const insets = useSafeAreaInsets()
  const { back, canGoBack, minimize, status, video, view, viewing } =
    useVideoContext()
  const isWatching = viewing?.place === "page"
  const isShorts = view.kind === "shorts" && status === "ready"
  useBackStep(
    isWatching
      ? minimize
      : canGoBack
        ? () => {
            Keyboard.dismiss()
            back()
          }
        : undefined
  )

  return (
    <>
      {isPhone ? null : <VideoSidebar />}
      <AppShellMain>
        {isPhone && isShorts ? null : <VideoHeader isPhone={isPhone} />}
        <View
          // A phone's short runs to the screen's edges: under the status bar,
          // and over the fade behind the tabs.
          className={cn("min-h-0 flex-1", isPhone && isShorts && "z-10")}
          style={isPhone && isShorts ? { marginTop: -insets.top } : undefined}
        >
          <View
            accessibilityElementsHidden={isWatching}
            importantForAccessibility={
              isWatching ? "no-hide-descendants" : "auto"
            }
            className="min-h-0 flex-1"
          >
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
          </View>
          {!isPhone && isWatching && video ? (
            <VideoWatch video={video} isPhone={false} />
          ) : null}
          {!isPhone && viewing?.place === "mini" ? <VideoMiniPlayer /> : null}
        </View>
        {isPhone && isWatching && video ? (
          <VideoWatch video={video} isPhone />
        ) : null}
      </AppShellMain>
      {isPhone ? <VideoTabs /> : null}
    </>
  )
}

export function Video01() {
  const video = useVideo({
    onSaveError: () =>
      notifyVideo("Couldn’t save that change, so it was put back."),
    onBeforeMove: markVideoDeparture,
  })
  return (
    // Outside the shell, which draws the phone's bar and what's in it.
    <VideoContext value={video}>
      <AppShell storage={null} storageKey="video-01">
        <Videos />
      </AppShell>
    </VideoContext>
  )
}
