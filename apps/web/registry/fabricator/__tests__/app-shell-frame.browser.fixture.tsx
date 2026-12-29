// The scenes app-shell-frame.browser.mjs drives, on the harness's bundler.
import * as React from "react"
import { createRoot } from "react-dom/client"

import {
  AppShell,
  AppShellContent,
  AppShellHeader,
  AppShellMain,
  AppShellPanel,
  AppShellPanelContent,
  AppShellPanelHeader,
  AppShellPanelTitle,
  AppShellStatusBar,
  AppShellTitlebar,
} from "@/registry/bases/__base__/ui/app-shell"
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarRail,
} from "@/registry/bases/__base__/ui/sidebar"

type Scene = {
  name: "shell" | "standalone"
  /** A translucent desktop window: the root paints glass in place of the frame. */
  isGlass?: boolean
  isCollapsed?: boolean
  collapsible?: "offcanvas" | "none"
  hasTitlebar?: boolean
  /** A sidebar with its own provider, inside the page. */
  hasNested?: boolean
}

declare global {
  interface Window {
    show: (scene: Scene) => void
  }
}

function Navigation() {
  return (
    <>
      <SidebarHeader>Acme</SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarMenu>
            {["Home", "Inbox", "Projects"].map((label, index) => (
              <SidebarMenuItem key={label}>
                <SidebarMenuButton isActive={index === 0}>
                  {label}
                </SidebarMenuButton>
              </SidebarMenuItem>
            ))}
          </SidebarMenu>
        </SidebarGroup>
      </SidebarContent>
    </>
  )
}

function ShellScene({
  isGlass,
  isCollapsed,
  collapsible = "offcanvas",
  hasTitlebar,
  hasNested,
}: Scene) {
  return (
    <AppShell
      storage={null}
      peek="hover"
      defaultOpen={!isCollapsed}
      window={isGlass ? { controls: "macos", isTranslucent: true } : undefined}
      titlebar={
        hasTitlebar ? <AppShellTitlebar>Launch notes</AppShellTitlebar> : null
      }
    >
      <Sidebar collapsible={collapsible}>
        <Navigation />
        {collapsible === "none" ? null : <SidebarRail />}
      </Sidebar>
      <AppShellMain>
        <AppShellHeader>Projects</AppShellHeader>
        <AppShellContent>
          {hasNested ? <StandaloneScene /> : "Design review on May 12."}
        </AppShellContent>
      </AppShellMain>
      <AppShellPanel id="details" label="Details" defaultOpen>
        <AppShellPanelHeader>
          <AppShellPanelTitle>Details</AppShellPanelTitle>
        </AppShellPanelHeader>
        <AppShellPanelContent>Owner: Ada</AppShellPanelContent>
      </AppShellPanel>
      <AppShellStatusBar>
        <span>Synced</span>
      </AppShellStatusBar>
    </AppShell>
  )
}

function StandaloneScene() {
  return (
    <SidebarProvider persist={false}>
      <Sidebar>
        <Navigation />
      </Sidebar>
      <SidebarInset>Design review on May 12.</SidebarInset>
    </SidebarProvider>
  )
}

const container = document.getElementById("root")
if (!container) throw new Error("The page has no #root.")
const root = createRoot(container)
let count = 0
window.show = (scene) => {
  count += 1
  // A fresh tree each time: defaultOpen is read once.
  root.render(
    scene.name === "shell" ? (
      <ShellScene key={count} {...scene} />
    ) : (
      <StandaloneScene key={count} />
    )
  )
}
