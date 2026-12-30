import * as React from "react"
import { View } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"

import { useBrowserContext } from "@/registry/bases/__base__/blocks/browser-01/hooks/use-browser"
import {
  AddressButton,
  PageSteps,
} from "@/registry/native/blocks/browser-01/components/browser-address"
import { BrowserIconButton } from "@/registry/native/blocks/browser-01/components/browser-controls"
import { BrowserDownloadIsland } from "@/registry/native/blocks/browser-01/components/browser-download"
import { browserIcons } from "@/registry/native/blocks/browser-01/components/browser-icons"
import {
  OnWindow,
  SpaceDots,
  SpaceSwiper,
} from "@/registry/native/blocks/browser-01/components/browser-swiper"
import { SpaceTabs } from "@/registry/native/blocks/browser-01/components/browser-tabs"
import {
  Sidebar,
  SidebarFooter,
  SidebarHeader,
  SidebarMenuSkeleton,
  SidebarTrigger,
  useSidebar,
} from "@/registry/native/ui/sidebar"

/** Everything but the page: where you are, the space's tabs and the spaces. */
export function BrowserSidebar() {
  const { addSpace, space, status } = useBrowserContext()
  const { isMobile } = useSidebar()
  return (
    <Sidebar variant="inset" collapsible="offcanvas">
      {isMobile ? (
        <View className="h-(--density-8) shrink-0" />
      ) : (
        <SidebarHeader>
          <View className="flex-row items-center gap-(--density-4)">
            <SidebarTrigger />
            <View className="flex-1" />
            <PageSteps tabId={space?.activeId ?? undefined} />
          </View>
          <View className="flex-row">
            <AddressButton tabId={space?.activeId ?? undefined} />
          </View>
        </SidebarHeader>
      )}
      {status === "loading" ? (
        <View className="flex-1 p-(--density-8)">
          {[0, 1, 2, 3, 4].map((row) => (
            <SidebarMenuSkeleton key={row} showIcon />
          ))}
        </View>
      ) : (
        <SpaceSwiper className="min-h-0 flex-1">
          {(entry) => <SpaceTabs space={entry} />}
        </SpaceSwiper>
      )}
      <SidebarFooter>
        {isMobile ? null : <BrowserDownloadIsland />}
        <View className="items-center">
          <SpaceDots onAdd={addSpace} />
        </View>
      </SidebarFooter>
    </Sidebar>
  )
}

/**
 * A phone's bar, under the page: each space with the page it's on, a swipe
 * apart, and the ways to its tabs and to a new one.
 */
export function BrowserPhoneBar() {
  const { ask } = useBrowserContext()
  const { setOpenMobile } = useSidebar()
  const { bottom } = useSafeAreaInsets()
  return (
    <OnWindow>
      <View
        className="shrink-0 gap-(--density-4) pt-(--density-8)"
        style={{ paddingBottom: Math.max(bottom - 8, 8) }}
      >
        <BrowserDownloadIsland />
        <SpaceSwiper className="w-full">
          {(entry) => (
            <View className="flex-row items-center px-(--density-8)">
              <PageSteps tabId={entry.activeId ?? undefined} />
              <View className="w-(--density-4)" />
              <AddressButton tabId={entry.activeId ?? undefined} />
            </View>
          )}
        </SpaceSwiper>
        <View className="flex-row items-center justify-between px-(--density-8)">
          <BrowserIconButton label="Tabs" onPress={() => setOpenMobile(true)}>
            {browserIcons.tabs}
          </BrowserIconButton>
          <SpaceDots />
          <BrowserIconButton label="New tab" onPress={() => ask("new tab")}>
            {browserIcons.add}
          </BrowserIconButton>
        </View>
      </View>
    </OnWindow>
  )
}
