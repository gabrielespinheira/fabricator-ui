import * as React from "react"
import { cn } from "cn"
import { View } from "react-native"
import Animated, {
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
} from "react-native-reanimated"
import {
  WebView,
  type WebViewNavigation,
  type WebViewProps,
} from "react-native-webview"

import { useBrowserContext } from "@/registry/bases/__base__/blocks/browser-01/hooks/use-browser"
import {
  getFullAddress,
  getSearchQuery,
} from "@/registry/bases/__base__/blocks/browser-01/lib/browser-address-model"
import { readPage } from "@/registry/bases/__base__/blocks/browser-01/lib/browser-api"
import {
  type BrowserTab,
  getPage,
  getTabName,
} from "@/registry/bases/__base__/blocks/browser-01/lib/browser-model"
import {
  AddressButton,
  PageSteps,
} from "@/registry/native/blocks/browser-01/components/browser-address"
import { BrowserIconButton } from "@/registry/native/blocks/browser-01/components/browser-controls"
import { browserIcons } from "@/registry/native/blocks/browser-01/components/browser-icons"
import {
  BrowserFailed,
  BrowserResults,
  BrowserStart,
} from "@/registry/native/blocks/browser-01/components/browser-results"
import { useAppShell } from "@/registry/native/ui/app-shell"
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/registry/native/ui/resizable"
import { SidebarTrigger, useSidebar } from "@/registry/native/ui/sidebar"

type FrameHandle = {
  goBack: () => void
  goForward: () => void
  injectJavaScript: (script: string) => void
  reload: () => void
}

// react-native-webview 14 types its class as `WebViewProps & P` with
// `P = undefined`, which TypeScript reads as no props at all.
const Frame = WebView as unknown as React.ComponentType<
  WebViewProps & { ref?: React.Ref<FrameHandle> }
>

/** Runs in the page: tells the app its title, and again whenever it changes. */
const TELL_TITLE = `(() => {
  const tell = () => window.ReactNativeWebView.postMessage(document.title)
  tell()
  new MutationObserver(tell).observe(document.head, {
    characterData: true, childList: true, subtree: true
  })
})(); true`

/**
 * Runs first: a film opened by its own address plays in the page. An iPhone
 * gives it the whole screen otherwise, over the app and its way back.
 */
const PLAY_INLINE = `(() => {
  if (!document.contentType.startsWith("video/")) return
  const keep = () => document.querySelector("video")?.setAttribute("playsinline", "")
  keep()
  new MutationObserver(keep).observe(document, { childList: true, subtree: true })
})(); true`

/**
 * One page of the web. The tab says where it should be. The page also goes
 * places by itself, as its links are pressed, and then it tells the tab.
 */
function WebPage({ tab, reloads }: { tab: BrowserTab; reloads: number }) {
  const { describe, follow, go, startDownload } = useBrowserContext()
  const { address } = getPage(tab)
  const wanted = getFullAddress(address)
  const frame = React.useRef<FrameHandle>(null)
  // A new `load` is a new web view, for one that failed or was shut down.
  const [{ load, uri }, setSource] = React.useState({ load: 0, uri: wanted })
  const [progress, setProgress] = React.useState(0)
  const [hasPainted, setHasPainted] = React.useState(false)
  const [hasFailed, setHasFailed] = React.useState(false)

  // The web view's own history, which the tab's outlives: a tab that slept has
  // its trail, and a new web view that has been nowhere.
  const history = React.useRef({ trail: [wanted], at: 0 })
  /** The tab's address as this knows it, ahead of the next render. */
  const known = React.useRef(address)
  /** On its way: a new address now is where the old one led. */
  const isMoving = React.useRef(true)

  const start = (to: string) => {
    history.current = { trail: [to], at: 0 }
    isMoving.current = true
    setHasFailed(false)
    setHasPainted(false)
    setSource((current) => ({ load: current.load + 1, uri: to }))
  }

  const move = React.useEffectEvent(() => {
    const { at, trail } = history.current
    known.current = address
    if (trail[at] === wanted) return
    if (hasFailed) {
      start(wanted)
      return
    }
    isMoving.current = true
    if (trail[at - 1] === wanted) {
      // Its own way back has the page as it was left, scrolled and all.
      history.current = { trail, at: at - 1 }
      frame.current?.goBack()
    } else if (trail[at + 1] === wanted) {
      history.current = { trail, at: at + 1 }
      frame.current?.goForward()
    } else {
      history.current = {
        trail: [...trail.slice(0, at + 1), wanted],
        at: at + 1,
      }
      frame.current?.injectJavaScript(
        `location.assign(${JSON.stringify(wanted)}); true`
      )
    }
  })
  React.useEffect(() => move(), [address])

  const reload = React.useEffectEvent(() => {
    isMoving.current = true
    if (hasFailed) start(wanted)
    else frame.current?.reload()
  })
  const lastReloads = React.useRef(reloads)
  React.useEffect(() => {
    if (lastReloads.current === reloads) return
    lastReloads.current = reloads
    reload()
  }, [reloads])

  const handleNavigation = ({ loading, url }: WebViewNavigation) => {
    if (!/^https?:/.test(url)) return
    const { at, trail } = history.current
    if (url !== trail[at]) {
      if (isMoving.current) {
        history.current = {
          trail: [...trail.slice(0, at), url, ...trail.slice(at + 1)],
          at,
        }
        describe(tab.id, known.current, { address: url })
      } else {
        history.current = {
          trail: [...trail.slice(0, at + 1), url],
          at: at + 1,
        }
        follow(tab.id, url)
      }
      known.current = url
    }
    isMoving.current = loading
  }

  return (
    <>
      <Frame
        key={load}
        ref={frame}
        source={{ uri }}
        accessibilityLabel={getTabName(tab)}
        allowsInlineMediaPlayback
        allowsFullscreenVideo
        // Hidden until it has something to show, which would be white first.
        style={{ flex: 1, opacity: hasPainted ? 1 : 0 }}
        onLoadProgress={({ nativeEvent }) => {
          setProgress(nativeEvent.progress)
          if (nativeEvent.progress > 0.6) setHasPainted(true)
        }}
        onLoadEnd={() => {
          setProgress(1)
          setHasPainted(true)
        }}
        onNavigationStateChange={handleNavigation}
        injectedJavaScriptBeforeContentLoaded={PLAY_INLINE}
        injectedJavaScript={TELL_TITLE}
        // A page could say anything here, as it could in its title. It only
        // ever names itself.
        onMessage={({ nativeEvent: { data, url } }) => {
          const { at, trail } = history.current
          if (url === trail[at] && data)
            describe(tab.id, known.current, { title: data.slice(0, 200) })
        }}
        onError={() => setHasFailed(true)}
        onOpenWindow={({ nativeEvent }) =>
          go(readPage(nativeEvent.targetUrl), "new tab")
        }
        onFileDownload={({ nativeEvent }) =>
          startDownload(nativeEvent.downloadUrl)
        }
        // The system closes web pages when memory runs out.
        onContentProcessDidTerminate={() => start(wanted)}
        onRenderProcessGone={() => start(wanted)}
      />
      {progress < 1 && !hasFailed ? (
        <View
          accessible
          role="progressbar"
          accessibilityLabel={`Loading ${getTabName(tab)}`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progress * 100)}
          pointerEvents="none"
          className="absolute inset-x-0 top-0 h-0.5"
        >
          <View
            className="h-full bg-primary"
            style={{ width: `${Math.max(progress, 0.1) * 100}%` }}
          />
        </View>
      ) : null}
      {hasFailed ? (
        <BrowserFailed address={address} onRetry={() => start(wanted)} />
      ) : null}
    </>
  )
}

function TabPage({ tab, reloads }: { tab: BrowserTab; reloads: number }) {
  const query = getSearchQuery(getPage(tab).address)
  return query === null ? (
    <WebPage tab={tab} reloads={reloads} />
  ) : (
    <BrowserResults key={query} query={query} />
  )
}

/** A page's own bar, for when the sidebar's can't speak for it. */
function PageBar({ tabId, isFirst }: { tabId?: string; isFirst: boolean }) {
  const { close, showAlone, shownIds } = useBrowserContext()
  const { open } = useSidebar()
  const isPair = shownIds.length > 1
  return (
    <View className="h-(--density-48) shrink-0 flex-row items-center gap-(--density-4) border-b border-border px-(--density-8)">
      {isFirst && !open ? <SidebarTrigger /> : null}
      <PageSteps tabId={tabId} />
      <AddressButton tabId={tabId} />
      {isPair && tabId ? (
        <BrowserIconButton
          label="Show only the other page"
          onPress={() => showAlone(shownIds.find((id) => id !== tabId))}
        >
          {browserIcons.close}
        </BrowserIconButton>
      ) : null}
      {!isPair && tabId && !open ? (
        <BrowserIconButton label="Close tab" onPress={() => close(tabId)}>
          {browserIcons.close}
        </BrowserIconButton>
      ) : null}
    </View>
  )
}

/** Between two pages. */
const GAP = 8

/** A page's card: the whole room, or its side of a pair. */
function PageCard({
  side,
  isShown = true,
  room,
  share,
  className,
  children,
  ...props
}: Omit<React.ComponentProps<typeof View>, "style"> & {
  side: "whole" | "start" | "end"
  isShown?: boolean
  room: number
  share: SharedValue<number>
}) {
  const style = useAnimatedStyle(() => {
    if (side === "whole") return { start: 0, end: 0 }
    const line = (share.get() / 100) * room
    return side === "start"
      ? { start: 0, end: room - line + GAP / 2 }
      : { start: line + GAP / 2, end: 0 }
  })
  return (
    <Animated.View
      pointerEvents={isShown ? "auto" : "none"}
      accessibilityElementsHidden={!isShown}
      importantForAccessibility={isShown ? "auto" : "no-hide-descendants"}
      className={cn(
        "corner-curve shadow-app-shell-card absolute inset-y-0 rounded-(--radius-surface) bg-surface-1",
        className
      )}
      // Out of sight and not unmounted: it keeps its place, and what's typed.
      style={[style, isShown ? undefined : { opacity: 0, zIndex: -1 }]}
      {...props}
    >
      <View className="corner-curve flex-1 overflow-hidden rounded-(--radius-surface)">
        {children}
      </View>
    </Animated.View>
  )
}

/**
 * Every page that's awake, each in its own card. They stay mounted: a page
 * taken out would load again, with whatever was being typed in it gone.
 */
export function BrowserPages() {
  const { awakeIds, reloads, select, shownIds, space, tabs } =
    useBrowserContext()
  const { size } = useAppShell()
  const { open } = useSidebar()
  const [room, setRoom] = React.useState(0)
  const share = useSharedValue(50)
  const isPhone = size === "phone"
  // A phone has room for one of a pair.
  const shown = isPhone && space?.activeId ? [space.activeId] : shownIds
  const isPair = shown.length > 1
  const hasBar = !isPhone && (isPair || !open)
  return (
    <View
      className="min-h-0 flex-1"
      onLayout={(event) => setRoom(event.nativeEvent.layout.width)}
    >
      {!shown.length ? (
        <PageCard side="whole" room={room} share={share}>
          {hasBar ? <PageBar isFirst /> : null}
          {space ? <BrowserStart /> : null}
        </PageCard>
      ) : null}
      {[...awakeIds].sort().map((id) => {
        const tab = tabs[id]
        const at = shown.indexOf(id)
        if (!tab) return null
        return (
          <PageCard
            key={id}
            accessibilityLabel={getTabName(tab)}
            side={isPair && at !== -1 ? (at === 0 ? "start" : "end") : "whole"}
            isShown={at !== -1}
            room={room}
            share={share}
            // The one of two that's touched is the one being used.
            onTouchStart={() => {
              if (isPair && at !== -1 && space?.activeId !== id) select(id)
            }}
          >
            {hasBar && at !== -1 ? (
              <PageBar tabId={id} isFirst={at === 0} />
            ) : null}
            <View className="min-h-0 flex-1">
              <TabPage tab={tab} reloads={reloads[id] ?? 0} />
            </View>
          </PageCard>
        )
      })}
      {isPair ? (
        // Over the pages, for the line's reach: only the line takes touches.
        <View pointerEvents="box-none" className="absolute inset-0">
          <ResizablePanelGroup
            pointerEvents="box-none"
            onLayoutChange={(layout) => share.set(layout.start ?? 50)}
          >
            <ResizablePanel id="start" minSize={280} pointerEvents="none" />
            <ResizableHandle
              withHandle
              variant="gutter"
              accessibilityLabel="Resize the pages"
            />
            <ResizablePanel id="end" minSize={280} pointerEvents="none" />
          </ResizablePanelGroup>
        </View>
      ) : null}
    </View>
  )
}
