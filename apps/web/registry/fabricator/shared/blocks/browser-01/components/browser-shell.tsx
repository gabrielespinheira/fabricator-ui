"use client"

import {
  AddressButton,
  PageSteps,
} from "@/registry/bases/__base__/blocks/browser-01/components/browser-address"
import { BrowserIconButton } from "@/registry/bases/__base__/blocks/browser-01/components/browser-controls"
import { BrowserDownloadIsland } from "@/registry/bases/__base__/blocks/browser-01/components/browser-download"
import { browserIcons } from "@/registry/bases/__base__/blocks/browser-01/components/browser-icons"
import {
  SpaceDots,
  SpaceSwiper,
} from "@/registry/bases/__base__/blocks/browser-01/components/browser-swiper"
import { SpaceTabs } from "@/registry/bases/__base__/blocks/browser-01/components/browser-tabs"
import { useBrowserContext } from "@/registry/bases/__base__/blocks/browser-01/hooks/use-browser"
import { useAppShell } from "@/registry/bases/__base__/ui/app-shell"
import {
  Sidebar,
  SidebarFooter,
  SidebarHeader,
  SidebarMenuSkeleton,
  SidebarRail,
  SidebarTrigger,
  useSidebar,
} from "@/registry/bases/__base__/ui/sidebar"

/** Everything but the page: where you are, the space's tabs and the spaces. */
export function BrowserSidebar() {
  const { addSpace, space, status } = useBrowserContext()
  const { isMobile, openMobile } = useSidebar()
  const { isDesktop } = useAppShell()
  return (
    <Sidebar variant="inset" collapsible="offcanvas">
      {isMobile ? (
        <div className="shrink-0 pt-[max(var(--density-8),env(safe-area-inset-top))]" />
      ) : (
        <SidebarHeader>
          <div className="flex items-center gap-(--density-2)">
            {/* A desktop window draws its own beside the window's buttons. */}
            {!isDesktop && <SidebarTrigger />}
            <span className="flex-1" />
            <PageSteps tabId={space?.activeId ?? undefined} />
          </div>
          <div className="flex">
            <AddressButton tabId={space?.activeId ?? undefined} />
          </div>
        </SidebarHeader>
      )}
      <nav aria-label="Tabs" className="flex min-h-0 flex-1 flex-col">
        {status === "loading" ? (
          <div className="flex flex-1 flex-col p-(--density-8)">
            {[0, 1, 2, 3, 4].map((row) => (
              <SidebarMenuSkeleton key={row} showIcon />
            ))}
          </div>
        ) : (
          <SpaceSwiper
            isLeading={!isMobile || openMobile}
            className="min-h-0 flex-1"
          >
            {(entry) => <SpaceTabs space={entry} />}
          </SpaceSwiper>
        )}
        <SidebarFooter>
          {!isMobile && <BrowserDownloadIsland />}
          <div className="flex justify-center">
            <SpaceDots onAdd={addSpace} />
          </div>
        </SidebarFooter>
      </nav>
      <SidebarRail />
    </Sidebar>
  )
}

/**
 * A phone's bar, under the page: each space with the page it's on, a swipe
 * apart, and the ways to its tabs and to a new one.
 */
export function BrowserPhoneBar() {
  const { ask } = useBrowserContext()
  const { openMobile, setOpenMobile } = useSidebar()
  return (
    <div className="flex shrink-0 flex-col gap-(--density-gap-4) pt-(--density-8) pb-[max(var(--density-8),env(safe-area-inset-bottom))]">
      <BrowserDownloadIsland />
      <SpaceSwiper isLeading={!openMobile} className="w-full">
        {(entry) => (
          <div className="flex items-center gap-(--density-gap-4) px-(--density-8)">
            <PageSteps tabId={entry.activeId ?? undefined} />
            <AddressButton tabId={entry.activeId ?? undefined} />
          </div>
        )}
      </SpaceSwiper>
      <div className="flex items-center justify-between px-(--density-8)">
        <BrowserIconButton label="Tabs" onClick={() => setOpenMobile(true)}>
          {browserIcons.tabs}
        </BrowserIconButton>
        <SpaceDots />
        <BrowserIconButton label="New tab" onClick={() => ask("new tab")}>
          {browserIcons.add}
        </BrowserIconButton>
      </div>
    </div>
  )
}
