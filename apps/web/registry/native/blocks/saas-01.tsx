// One company's day in one workspace: thirteen apps over the same records. A
// customer renews today and a bug blocks it, and the bug, its fix, the case,
// the brief, the call and the contract each live in a different app. Merging
// the fix in Files moves all of them at once (lib/saas-model).
//
// The records live above the layout, so turning the device keeps them. A
// phone opens an app from the bar at the bottom, on its list first, and a
// record takes the whole screen. Files' explorer and what is linked to the
// customer are panels: beside the app on a tablet, over it on a phone.
// Android's back leaves a record for its list, then the app for Home.
//
// Calendar and Rooms report their changes to the Toast's own stack, so the
// screen mounts its Toaster; the rest go to Sonner, which your root mounts.
import * as React from "react"
import { BackHandler } from "react-native"

import {
  SaasProvider,
  useSaas,
} from "@/registry/bases/__base__/blocks/saas-01/hooks/use-saas"
import { SUB_SIDEBAR_APPS } from "@/registry/bases/__base__/blocks/saas-01/lib/saas-apps"
import { SaasAppView } from "@/registry/native/blocks/saas-01/components/saas-app-view"
import { SaasCommand } from "@/registry/native/blocks/saas-01/components/saas-command"
import { SaasFilesPanel } from "@/registry/native/blocks/saas-01/components/saas-files-panel"
import { SaasHome } from "@/registry/native/blocks/saas-01/components/saas-home"
import { SaasLinkedPanel } from "@/registry/native/blocks/saas-01/components/saas-linked-panel"
import { useAnnouncedLoading } from "@/registry/native/blocks/saas-01/components/saas-loading"
import {
  SaasBottomBar,
  SaasSidebar,
} from "@/registry/native/blocks/saas-01/components/saas-sidebar"
import {
  AppShell,
  AppShellMain,
  useAppShell,
} from "@/registry/native/ui/app-shell"
import { Toaster } from "@/registry/native/ui/toast"

/** Android's back button steps back inside the block while `onBack` is set. */
function useBackStep(onBack: (() => void) | undefined) {
  const step = React.useEffectEvent(() => onBack?.())
  const isActive = onBack !== undefined
  // Registered once per stretch, so a sheet opened meanwhile, whose own
  // listener is newer, still closes first.
  React.useEffect(() => {
    if (!isActive) return
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        step()
        return true
      }
    )
    return () => subscription.remove()
  }, [isActive])
}

export function Saas01({
  onSignOut,
}: {
  /** Signs the person out, from the menu under the navigation. */
  onSignOut?: () => void
}) {
  return (
    <SaasProvider>
      <Toaster>
        <Shell onSignOut={onSignOut} />
      </Toaster>
    </SaasProvider>
  )
}

function Shell({ onSignOut }: { onSignOut?: () => void }) {
  const { state, answers } = useSaas()
  // One that didn't load has no records to list.
  const hasSubSidebar = SUB_SIDEBAR_APPS.some(
    (app) => app === state.app && answers[app] !== "failed"
  )
  return (
    <AppShell storage={null} storageKey="saas-01" hasSubSidebar={hasSubSidebar}>
      <Workspace onSignOut={onSignOut} />
    </AppShell>
  )
}

function Workspace({ onSignOut }: { onSignOut?: () => void }) {
  const { state, dispatch, open } = useSaas()
  const { size } = useAppShell()
  const [isSearching, setSearching] = React.useState(false)
  useAnnouncedLoading()
  useBackStep(
    size === "phone" && state.isDetail
      ? () => dispatch({ type: "back" })
      : state.app === "home"
        ? undefined
        : () => open("home")
  )

  return (
    <>
      <SaasSidebar onSearch={() => setSearching(true)} onSignOut={onSignOut} />
      <AppShellMain>
        {state.app === "home" ? (
          <SaasHome onSearch={() => setSearching(true)} />
        ) : (
          // Keyed by app: each opens on its own state.
          <SaasAppView key={state.app} app={state.app} />
        )}
      </AppShellMain>
      {state.app === "files" ? <SaasFilesPanel /> : null}
      <SaasLinkedPanel />
      <SaasBottomBar />
      <SaasCommand isOpen={isSearching} onOpenChange={setSearching} />
    </>
  )
}
