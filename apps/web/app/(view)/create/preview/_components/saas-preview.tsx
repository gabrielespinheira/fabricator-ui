"use client"

import * as React from "react"
import { cn } from "cn"

import { SaasAppView } from "@/styles/base-fabricator/blocks/saas-01/components/saas-app-view"
import { SaasCommand } from "@/styles/base-fabricator/blocks/saas-01/components/saas-command"
import { SaasFilesPanel } from "@/styles/base-fabricator/blocks/saas-01/components/saas-files-panel"
import { SaasHome } from "@/styles/base-fabricator/blocks/saas-01/components/saas-home"
import { APP_ICONS } from "@/styles/base-fabricator/blocks/saas-01/components/saas-icons"
import { SaasLinkedPanel } from "@/styles/base-fabricator/blocks/saas-01/components/saas-linked-panel"
import { SaasLoadingStatus } from "@/styles/base-fabricator/blocks/saas-01/components/saas-loading"
import {
  SaasBottomBar,
  SaasSidebar,
} from "@/styles/base-fabricator/blocks/saas-01/components/saas-sidebar"
import {
  SaasProvider,
  useSaas,
} from "@/styles/base-fabricator/blocks/saas-01/hooks/use-saas"
import { SAAS_GROUPS } from "@/styles/base-fabricator/blocks/saas-01/lib/saas-apps"
import {
  AppShell,
  AppShellMain,
  useShellShortcut,
} from "@/styles/base-fabricator/ui/app-shell"
import { Button } from "@/styles/base-fabricator/ui/button"
import { FrameReady } from "@/app/(view)/view/[style]/[name]/frame-ready"

/**
 * The SaaS block as the app being set up, working as it does on its own page.
 * Its parts are put together here because the App Shell switch takes away the
 * sidebar and the bottom bar while the open app keeps its records. Nothing is
 * stored, so the preview and the block's own page don't share a layout.
 */
export function SaasPreview({ hasShell }: { hasShell: boolean }) {
  return (
    <AppShell
      storage={null}
      // At its end, a scroll carries on to the page around the frame (so does
      // the document's, below). Without the sidebar, headers have no toggle.
      className={cn(
        "[&_[data-slot=app-shell-content]]:overscroll-auto",
        !hasShell &&
          "[&_[data-slot=app-shell-header]]:ps-4 [&_[data-slot=sidebar-trigger]]:hidden"
      )}
    >
      <FrameReady />
      {/* The root layout stops a scroll at the document's edge. */}
      <style>{"html, body { overscroll-behavior: auto }"}</style>
      <SaasProvider>
        <Workspace hasShell={hasShell} />
      </SaasProvider>
    </AppShell>
  )
}

function Workspace({ hasShell }: { hasShell: boolean }) {
  const { state } = useSaas()
  const [isSearching, setSearching] = React.useState(false)
  const search = () => setSearching(true)
  useShellShortcut(
    { id: "saas.search", keys: "mod+k", label: "Search", allowInInputs: true },
    search
  )

  return (
    <>
      {hasShell && <SaasSidebar onSearch={search} />}
      <AppShellMain>
        <SaasLoadingStatus />
        {!hasShell && <PlainNav />}
        {state.app === "home" ? (
          <SaasHome onSearch={search} />
        ) : (
          <SaasAppView app={state.app} />
        )}
        {hasShell && <SaasBottomBar />}
      </AppShellMain>
      {state.app === "files" && <SaasFilesPanel />}
      <SaasLinkedPanel />
      <SaasCommand isOpen={isSearching} onOpenChange={setSearching} />
    </>
  )
}

/** Without the shell, a plain row of links still reaches every app. */
function PlainNav() {
  const { state, open } = useSaas()

  return (
    <nav
      aria-label="Apps"
      className="flex shrink-0 [scrollbar-width:none] gap-1 overflow-x-auto px-3 pt-3"
    >
      {SAAS_GROUPS.flatMap(({ apps }) => apps).map(({ id, label }) => (
        <Button
          key={id}
          size="sm"
          variant={state.app === id ? "secondary" : "ghost"}
          aria-current={state.app === id ? "page" : undefined}
          onClick={() => open(id)}
        >
          {APP_ICONS[id]}
          {label}
        </Button>
      ))}
    </nav>
  )
}
