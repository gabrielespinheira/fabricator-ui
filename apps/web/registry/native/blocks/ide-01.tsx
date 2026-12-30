// One file, seen everywhere. Each is one document that every editor, diff and
// list reads, so an edit moves the other side of a split, the change marks,
// the dot on the tab, the tests and the next commit at once, and undo works
// from any of them.
//
// A phone shows one file at a time. What it's best at is reading a change and
// committing it; typing gets a row of keys over the keyboard. Toasts report
// what happened: mount your Toaster once, beside the app's portal host.

import * as React from "react"
import { BackHandler, Keyboard, useWindowDimensions, View } from "react-native"

import {
  IdeContext,
  useIde,
  useIdeContext,
} from "@/registry/bases/__base__/blocks/ide-01/hooks/use-ide"
import { createIdeProject } from "@/registry/bases/__base__/blocks/ide-01/lib/ide-project"
import { SHELL_BREAKPOINTS } from "@/registry/bases/__base__/lib/app-shell-model"
import { IdeBottomPanel } from "@/registry/native/blocks/ide-01/components/ide-bottom"
import { IdeCommandMenu } from "@/registry/native/blocks/ide-01/components/ide-command"
import { IdeEditors } from "@/registry/native/blocks/ide-01/components/ide-editors"
import {
  IdePage,
  notifyIde,
} from "@/registry/native/blocks/ide-01/components/ide-parts"
import { IdePhoneFile } from "@/registry/native/blocks/ide-01/components/ide-phone"
import {
  IdeRail,
  IdeStatusBar,
  IdeTabs,
  IdeTitlebar,
} from "@/registry/native/blocks/ide-01/components/ide-shell"
import {
  IdeSidePanel,
  IdeSideView,
} from "@/registry/native/blocks/ide-01/components/ide-side"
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
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/registry/native/ui/resizable"

/** Android's back button steps back inside the block while `onBack` is set. */
function useBackStep(onBack: (() => void) | undefined) {
  const latest = React.useRef(onBack)
  React.useEffect(() => {
    latest.current = onBack
  })
  const isActive = onBack !== undefined
  // Registered once per stretch, so a sheet opened meanwhile, whose own
  // listener is newer, still closes first.
  React.useEffect(() => {
    if (!isActive) return
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        latest.current?.()
        return true
      }
    )
    return () => subscription.remove()
  }, [isActive])
}

function Workspace() {
  const { bottom, isReading, reload, side, status, stopReading, tabs } =
    useIdeContext()
  const { size } = useAppShell()
  const isPhone = size === "phone"
  const reading = isPhone && isReading ? tabs.active : null
  useBackStep(
    reading
      ? () => {
          Keyboard.dismiss()
          stopReading()
        }
      : undefined
  )

  if (status === "error")
    return (
      <AppShellMain>
        <Empty className="flex-1">
          <EmptyHeader>
            <EmptyTitle>The project didn’t open</EmptyTitle>
            <EmptyDescription>
              Check your connection. Nothing in it has changed.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button variant="outline" onPress={reload}>
              Try again
            </Button>
          </EmptyContent>
        </Empty>
      </AppShellMain>
    )

  if (isPhone)
    return (
      <>
        <AppShellMain>
          <View
            accessibilityElementsHidden={reading !== null}
            importantForAccessibility={reading ? "no-hide-descendants" : "auto"}
            className="min-h-0 flex-1"
          >
            {side === "run" ? (
              <IdePage hasFields>
                <IdeBottomPanel isPage />
              </IdePage>
            ) : (
              <IdeSideView side={side} />
            )}
          </View>
          {reading ? <IdePhoneFile tab={reading} /> : null}
        </AppShellMain>
        <IdeTabs />
      </>
    )

  return (
    <>
      <IdeRail />
      <IdeSidePanel />
      <AppShellMain>
        <IdePage hasFields>
          <ResizablePanelGroup
            orientation="vertical"
            className="min-h-0 flex-1"
          >
            <ResizablePanel id="ide-editors" minSize={160}>
              <IdeEditors />
            </ResizablePanel>
            {bottom.isOpen
              ? [
                  <ResizableHandle
                    key="handle"
                    accessibilityLabel="Resize the panel"
                  />,
                  <ResizablePanel
                    key="ide-bottom"
                    id="ide-bottom"
                    defaultSize={260}
                    minSize={112}
                  >
                    <IdeBottomPanel />
                  </ResizablePanel>,
                ]
              : null}
          </ResizablePanelGroup>
        </IdePage>
      </AppShellMain>
      <IdeStatusBar />
    </>
  )
}

// The editor brings the documents' engine with it, so there's nothing to wait for.
const loadEngine = () => ({ createIdeProject })

export function Ide01() {
  const ide = useIde({ notify: notifyIde, loadEngine })
  const [isSearching, setSearching] = React.useState(false)
  const { width } = useWindowDimensions()
  return (
    // Outside the shell, which draws the phone's bar and what's in it.
    <IdeContext value={ide}>
      <AppShell
        storage={null}
        storageKey="ide-01"
        // The rail is all there is of the sidebar.
        open={false}
        minMainWidth={400}
        titlebar={
          width < SHELL_BREAKPOINTS.tablet ? undefined : (
            <IdeTitlebar onSearch={() => setSearching(true)} />
          )
        }
      >
        <Workspace />
        <IdeCommandMenu isOpen={isSearching} onOpenChange={setSearching} />
      </AppShell>
    </IdeContext>
  )
}
