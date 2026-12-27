"use client"

import * as React from "react"

import { SaasAppView } from "@/registry/bases/__base__/blocks/saas-01/components/saas-app-view"
import { SaasCommand } from "@/registry/bases/__base__/blocks/saas-01/components/saas-command"
import { SaasFilesPanel } from "@/registry/bases/__base__/blocks/saas-01/components/saas-files-panel"
import { SaasHome } from "@/registry/bases/__base__/blocks/saas-01/components/saas-home"
import { SaasLinkedPanel } from "@/registry/bases/__base__/blocks/saas-01/components/saas-linked-panel"
import { SaasLoadingStatus } from "@/registry/bases/__base__/blocks/saas-01/components/saas-loading"
import {
  SaasBottomBar,
  SaasSidebar,
} from "@/registry/bases/__base__/blocks/saas-01/components/saas-sidebar"
import {
  SaasProvider,
  useSaas,
} from "@/registry/bases/__base__/blocks/saas-01/hooks/use-saas"
import { SUB_SIDEBAR_APPS } from "@/registry/bases/__base__/blocks/saas-01/lib/saas-apps"
import {
  AppShell,
  AppShellMain,
  useShellShortcut,
} from "@/registry/bases/__base__/ui/app-shell"

// One company's day in one workspace: thirteen apps over the same records.
// A customer renews today and a bug blocks it, and the bug, its fix, the case,
// the brief, the call and the contract each live in a different app. Merging
// the fix in Files moves all of them at once (lib/saas-model).
//
// Each app is a file in components/ and loads the first time it opens. Files
// also has a panel, which renders beside the main column here. Keep the apps
// you need, delete the rest from saas-apps, saas-app-view and the model, and
// give each a route when you add your router. Mount your Toaster in
// the root layout: changes report themselves there, with Undo.

export default function SaasPage() {
  return (
    <SaasProvider>
      <Shell />
    </SaasProvider>
  )
}

function Shell() {
  const { state, answers } = useSaas()
  // One that didn't load has no records to list.
  const hasSubSidebar = SUB_SIDEBAR_APPS.some(
    (app) => app === state.app && answers[app] !== "failed"
  )
  return (
    <AppShell storageKey="saas-01" hasSubSidebar={hasSubSidebar}>
      <Workspace />
    </AppShell>
  )
}

function Workspace() {
  const { state } = useSaas()
  const [isSearching, setSearching] = React.useState(false)
  useShellShortcut(
    { id: "saas.search", keys: "mod+k", label: "Search", allowInInputs: true },
    () => setSearching(true)
  )

  return (
    <>
      <SaasSidebar onSearch={() => setSearching(true)} />
      <AppShellMain>
        <SaasLoadingStatus />
        {state.app === "home" ? (
          <SaasHome onSearch={() => setSearching(true)} />
        ) : (
          <SaasAppView app={state.app} />
        )}
        <SaasBottomBar />
      </AppShellMain>
      {state.app === "files" && <SaasFilesPanel />}
      <SaasLinkedPanel />
      <SaasCommand isOpen={isSearching} onOpenChange={setSearching} />
    </>
  )
}
