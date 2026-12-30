"use client"

import * as React from "react"
import { cn } from "cn"

import {
  AddressButton,
  PageSteps,
} from "@/registry/bases/__base__/blocks/browser-01/components/browser-address"
import { BrowserIconButton } from "@/registry/bases/__base__/blocks/browser-01/components/browser-controls"
import { browserIcons } from "@/registry/bases/__base__/blocks/browser-01/components/browser-icons"
import {
  BrowserRefused,
  BrowserResults,
  BrowserStart,
} from "@/registry/bases/__base__/blocks/browser-01/components/browser-results"
import { useBrowserContext } from "@/registry/bases/__base__/blocks/browser-01/hooks/use-browser"
import { getSearchQuery } from "@/registry/bases/__base__/blocks/browser-01/lib/browser-address-model"
import { canShowInside } from "@/registry/bases/__base__/blocks/browser-01/lib/browser-api"
import {
  type BrowserTab,
  getPage,
  getTabName,
} from "@/registry/bases/__base__/blocks/browser-01/lib/browser-model"
import { useAppShell } from "@/registry/bases/__base__/ui/app-shell"
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/registry/bases/__base__/ui/resizable"
import {
  SidebarTrigger,
  useSidebar,
} from "@/registry/bases/__base__/ui/sidebar"
import { Spinner } from "@/registry/bases/__base__/ui/spinner"

/**
 * One page of the web. An iframe shows only sites that allow it. In Electron,
 * return a `<webview src={address} />` or a WebContentsView here instead: it
 * shows any site, and says where the page has gone and what it's called.
 */
function Frame({ address, title }: { address: string; title: string }) {
  const [isLoaded, setLoaded] = React.useState(false)
  return (
    <>
      {!isLoaded && (
        <div className="absolute inset-0 flex items-center justify-center">
          <Spinner aria-label={`Loading ${title}`} />
        </div>
      )}
      <iframe
        src={address}
        title={title}
        allow="autoplay; clipboard-write; fullscreen"
        sandbox="allow-downloads allow-forms allow-modals allow-popups allow-same-origin allow-scripts"
        // Hidden until it has something to show, which would be white first.
        className={cn(
          "size-full border-0 transition-opacity duration-feedback",
          !isLoaded && "opacity-0"
        )}
        onLoad={() => setLoaded(true)}
      />
    </>
  )
}

function TabPage({ tab, reloads }: { tab: BrowserTab; reloads: number }) {
  const { address } = getPage(tab)
  const query = getSearchQuery(address)
  if (query !== null) return <BrowserResults key={query} query={query} />
  if (!canShowInside(address)) return <BrowserRefused address={address} />
  return (
    <Frame
      key={`${address} ${reloads}`}
      address={address}
      title={getTabName(tab)}
    />
  )
}

/** A page's own bar, for when the sidebar's can't speak for it. */
function PageBar({ tabId, isFirst }: { tabId?: string; isFirst: boolean }) {
  const { close, showAlone, shownIds } = useBrowserContext()
  const { open } = useSidebar()
  const isPair = shownIds.length > 1
  return (
    <div className="flex h-(--density-40) shrink-0 items-center gap-(--density-2) border-b px-(--density-6) [--app-shell-frame-muted:var(--muted-foreground)]">
      {isFirst && !open && <SidebarTrigger />}
      <PageSteps tabId={tabId} />
      <AddressButton tabId={tabId} />
      {isPair && tabId && (
        <BrowserIconButton
          label="Show only the other page"
          onClick={() => showAlone(shownIds.find((id) => id !== tabId))}
        >
          {browserIcons.close}
        </BrowserIconButton>
      )}
      {!isPair && tabId && !open && (
        <BrowserIconButton label="Close tab" onClick={() => close(tabId)}>
          {browserIcons.close}
        </BrowserIconButton>
      )}
    </div>
  )
}

/**
 * Every page that's awake, each in its own card. They stay mounted and in one
 * order: a page moved in the document would load again, with whatever was being
 * typed in it gone.
 */
export function BrowserPages() {
  const { awakeIds, isDragging, reloads, select, shownIds, space, tabs } =
    useBrowserContext()
  const { size } = useAppShell()
  const { open } = useSidebar()
  const ref = React.useRef<HTMLDivElement>(null)
  const isPhone = size === "phone"
  // A phone has room for one of a pair.
  const shown = isPhone && space?.activeId ? [space.activeId] : shownIds
  const isPair = shown.length > 1
  const hasBar = !isPhone && (isPair || !open)
  return (
    <div
      ref={ref}
      // Pages take the pointer for themselves, and with it whatever is being
      // dragged over them.
      data-dragging={isDragging ? "" : undefined}
      className="relative min-h-0 flex-1 [--pair-share:50%] group-data-resizing/app-shell:[&_iframe]:pointer-events-none has-data-[separator=active]:[&_iframe]:pointer-events-none data-dragging:[&_iframe]:pointer-events-none"
    >
      {isPair && (
        <ResizablePanelGroup
          onLayoutChange={(layout) =>
            ref.current?.style.setProperty("--pair-share", `${layout.start}%`)
          }
        >
          <ResizablePanel id="start" minSize={280} />
          <ResizableHandle variant="gutter" aria-label="Resize the pages" />
          <ResizablePanel id="end" minSize={280} />
        </ResizablePanelGroup>
      )}
      {!shown.length && (
        <div className="absolute inset-0 flex flex-col overflow-hidden rounded-(--app-shell-card-radius) bg-surface-1 shadow-(--app-shell-card-shadow)">
          {hasBar && <PageBar isFirst />}
          {space && <BrowserStart />}
        </div>
      )}
      {awakeIds.toSorted().map((id) => {
        const tab = tabs[id]
        const at = shown.indexOf(id)
        if (!tab) return null
        return (
          <section
            key={id}
            aria-label={getTabName(tab)}
            inert={at === -1}
            className={cn(
              "absolute inset-y-0 flex flex-col overflow-hidden rounded-(--app-shell-card-radius) bg-surface-1 shadow-(--app-shell-card-shadow)",
              at === -1 && "invisible",
              !isPair && "inset-x-0",
              isPair &&
                (at === 0
                  ? "start-0 w-[calc(var(--pair-share)-var(--density-4))]"
                  : "end-0 w-[calc(100%-var(--pair-share)-var(--density-4))]")
            )}
          >
            {hasBar && at !== -1 && <PageBar tabId={id} isFirst={at === 0} />}
            <div
              className="relative min-h-0 flex-1"
              // A press inside a page is the page's own, but focus says which
              // of two is being used.
              onFocusCapture={() => {
                if (isPair && space?.activeId !== id) select(id)
              }}
            >
              <TabPage tab={tab} reloads={reloads[id] ?? 0} />
            </div>
          </section>
        )
      })}
    </div>
  )
}
