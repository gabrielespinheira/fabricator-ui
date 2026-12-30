"use client"

import { BrowserAddress } from "@/registry/bases/__base__/blocks/browser-01/components/browser-address"
import {
  notifyBrowser,
  saveFile,
} from "@/registry/bases/__base__/blocks/browser-01/components/browser-controls"
import { BrowserPages } from "@/registry/bases/__base__/blocks/browser-01/components/browser-pages"
import {
  BrowserPhoneBar,
  BrowserSidebar,
} from "@/registry/bases/__base__/blocks/browser-01/components/browser-shell"
import { BrowserWindow } from "@/registry/bases/__base__/blocks/browser-01/components/browser-swiper"
import {
  BrowserContext,
  useBrowser,
  useBrowserContext,
} from "@/registry/bases/__base__/blocks/browser-01/hooks/use-browser"
import { getTabName } from "@/registry/bases/__base__/blocks/browser-01/lib/browser-model"
import {
  AppShell,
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

// Spaces: work, home and whatever else, each with its own colour, pinned tabs
// and folders. Swipe the sidebar and the whole window goes to the next one.
//
// On the web its pages are iframes, so only sites that allow it are shown. In
// Electron, pass `window` to AppShell and swap the frame in
// components/browser-pages for a real web view.

/** Pages that stay loaded behind the ones on screen. */
const AWAKE_TABS = 4

/** The keys. Letters by themselves, since the browser around this one has the
 * others. In a desktop app, `keys` are free to be "mod+t" and the like. */
function BrowserKeys() {
  const { ask, close, goToNeighbor, reopen, space } = useBrowserContext()
  const activeId = space?.activeId
  useShellShortcut(
    { id: "browser.new", keys: "mod+t", webKeys: "t", label: "New tab" },
    () => ask("new tab")
  )
  useShellShortcut(
    { id: "browser.address", keys: "mod+l", webKeys: "l", label: "Address" },
    () => ask(activeId ? "here" : "new tab")
  )
  useShellShortcut(
    {
      id: "browser.close",
      keys: "mod+w",
      webKeys: "w",
      label: "Close tab",
      enabled: Boolean(activeId),
    },
    () => activeId && close(activeId)
  )
  useShellShortcut(
    {
      id: "browser.reopen",
      keys: "mod+shift+t",
      webKeys: "shift+t",
      label: "Reopen closed tab",
    },
    reopen
  )
  useShellShortcut(
    {
      id: "browser.beside",
      keys: "mod+\\",
      webKeys: "\\",
      label: "Open beside this page",
      enabled: Boolean(activeId),
    },
    () => ask("beside")
  )
  useShellShortcut(
    { id: "browser.previous", keys: "[", label: "Previous space" },
    () => goToNeighbor(-1)
  )
  useShellShortcut({ id: "browser.next", keys: "]", label: "Next space" }, () =>
    goToNeighbor(1)
  )
  return null
}

function Browser() {
  const { activeTab, reload, space, status } = useBrowserContext()
  const { contentId, size } = useAppShell()

  return (
    <>
      <BrowserSidebar />
      {/* The pages are the cards here, so the column is only the window. */}
      <AppShellMain
        id={contentId}
        tabIndex={-1}
        className="bg-(--app-shell-frame) outline-none max-md:px-(--density-8) max-md:pt-[max(var(--density-8),env(safe-area-inset-top))] md:overflow-visible md:bg-transparent! md:shadow-none!"
      >
        <h1 className="sr-only">
          {activeTab ? getTabName(activeTab) : (space?.name ?? "Browser")}
        </h1>
        {status === "error" ? (
          <Empty className="flex-1">
            <EmptyHeader>
              <EmptyTitle>Your tabs didn’t load</EmptyTitle>
              <EmptyDescription>
                Check your connection. They’re all still there.
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button variant="outline" onClick={reload}>
                Try again
              </Button>
            </EmptyContent>
          </Empty>
        ) : (
          <BrowserPages />
        )}
        {size === "phone" && status === "ready" && <BrowserPhoneBar />}
      </AppShellMain>
      <BrowserAddress />
      <BrowserKeys />
    </>
  )
}

export default function BrowserPage() {
  const browser = useBrowser({
    awakeTabs: AWAKE_TABS,
    notify: notifyBrowser,
    saveFile,
  })
  return (
    // Outside the shell, which is drawn in the colour of the space.
    <BrowserContext value={browser}>
      <BrowserWindow>
        <AppShell
          storageKey="browser-01"
          mobileNav="sidebar"
          peek="hover"
          className="[--app-shell-frame-fill:var(--browser-light-frame)] [--app-shell-frame-muted:var(--browser-light-muted)] dark:[--app-shell-frame-fill:var(--browser-dark-frame)] dark:[--app-shell-frame-muted:var(--browser-dark-muted)]"
        >
          <Browser />
        </AppShell>
      </BrowserWindow>
    </BrowserContext>
  )
}
