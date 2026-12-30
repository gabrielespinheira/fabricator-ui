// Spaces: work, home and whatever else, each with its own colour, pinned tabs
// and folders. Swipe the tabs, or the bar under a phone's page, and the whole
// window goes to the next one.
//
// Its pages are real web views, so every site opens, links are followed in the
// tab's own trail and Back finds a page as it was left. Toasts report what
// happened: mount your Toaster once, beside the app's portal host.

import * as React from "react"
import { BackHandler, View } from "react-native"

import {
  BrowserContext,
  useBrowser,
  useBrowserContext,
} from "@/registry/bases/__base__/blocks/browser-01/hooks/use-browser"
import { BrowserAddress } from "@/registry/native/blocks/browser-01/components/browser-address"
import {
  notifyBrowser,
  saveFile,
} from "@/registry/native/blocks/browser-01/components/browser-controls"
import { BrowserPages } from "@/registry/native/blocks/browser-01/components/browser-pages"
import {
  BrowserPhoneBar,
  BrowserSidebar,
} from "@/registry/native/blocks/browser-01/components/browser-shell"
import {
  BrowserWindow,
  WindowFill,
} from "@/registry/native/blocks/browser-01/components/browser-swiper"
import {
  AppShell,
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

/** Pages that stay loaded behind the ones on screen. Each is a web view. */
const AWAKE_TABS = 3

/** Android's back button goes back in the tab, for as long as it can. */
function useBackButton() {
  const { activeTab, step } = useBrowserContext()
  const canGoBack = Boolean(activeTab && activeTab.at > 0)
  const goBack = React.useEffectEvent(() => {
    if (activeTab) step(activeTab.id, -1)
  })
  // Registered once per stretch, so a menu opened meanwhile, whose own
  // listener is newer, still closes first.
  React.useEffect(() => {
    if (!canGoBack) return
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        goBack()
        return true
      }
    )
    return () => subscription.remove()
  }, [canGoBack])
}

function Browser() {
  const { reload, status } = useBrowserContext()
  const { size } = useAppShell()
  const isPhone = size === "phone"
  useBackButton()

  return (
    <>
      <BrowserSidebar />
      {/* The pages are the cards here, so the column is only the window. */}
      <AppShellMain className="bg-transparent data-[layout=card]:overflow-visible data-[layout=card]:bg-transparent data-[layout=card]:shadow-none">
        {isPhone ? <WindowFill /> : null}
        {status === "error" ? (
          <Empty>
            <EmptyHeader>
              <EmptyTitle>Your tabs didn’t load</EmptyTitle>
              <EmptyDescription>
                Check your connection. They’re all still there.
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button variant="outline" onPress={reload}>
                Try again
              </Button>
            </EmptyContent>
          </Empty>
        ) : (
          <View
            data-phone={isPhone}
            className="min-h-0 flex-1 data-[phone=true]:px-(--density-8)"
          >
            <BrowserPages />
          </View>
        )}
        {isPhone && status === "ready" ? <BrowserPhoneBar /> : null}
      </AppShellMain>
      <BrowserAddress />
    </>
  )
}

export function Browser01() {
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
          className="bg-transparent"
        >
          <Browser />
        </AppShell>
      </BrowserWindow>
    </BrowserContext>
  )
}
