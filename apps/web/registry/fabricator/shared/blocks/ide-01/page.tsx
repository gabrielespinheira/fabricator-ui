"use client"

import * as React from "react"

import { IdeBottomPanel } from "@/registry/bases/__base__/blocks/ide-01/components/ide-bottom"
import { IdeCommandMenu } from "@/registry/bases/__base__/blocks/ide-01/components/ide-command"
import { IdeEditors } from "@/registry/bases/__base__/blocks/ide-01/components/ide-editors"
import { notifyIde } from "@/registry/bases/__base__/blocks/ide-01/components/ide-parts"
import { IdePhoneFile } from "@/registry/bases/__base__/blocks/ide-01/components/ide-phone"
import {
  IdeRail,
  IdeStatusBar,
  IdeTabs,
  IdeTitlebar,
} from "@/registry/bases/__base__/blocks/ide-01/components/ide-shell"
import {
  IdeSidePanel,
  IdeSideView,
} from "@/registry/bases/__base__/blocks/ide-01/components/ide-side"
import {
  IdeContext,
  useIde,
  useIdeContext,
} from "@/registry/bases/__base__/blocks/ide-01/hooks/use-ide"
import {
  AppShell,
  AppShellContent,
  AppShellMain,
  useAppShell,
} from "@/registry/bases/__base__/ui/app-shell"
import { Button } from "@/registry/bases/__base__/ui/button"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/registry/bases/__base__/ui/empty"
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/registry/bases/__base__/ui/resizable"

// One file, seen everywhere. Each is one document that every editor, diff and
// list reads, so an edit moves the other side of a split, the change marks,
// the dot on the tab, the tests and the next commit at once, and undo works
// from any of them.
//
// A phone shows one file at a time. What it's best at is reading a change and
// committing it.

function Workspace() {
  const { bottom, isReading, reload, side, status, tabs } = useIdeContext()
  const { size } = useAppShell()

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
            <Button variant="outline" onClick={reload}>
              Try again
            </Button>
          </EmptyContent>
        </Empty>
      </AppShellMain>
    )

  if (size === "phone")
    return (
      <>
        <AppShellMain>
          {isReading && tabs.active ? (
            <IdePhoneFile tab={tabs.active} />
          ) : side === "run" ? (
            <AppShellContent className="flex flex-col overflow-hidden">
              <IdeBottomPanel isPage />
            </AppShellContent>
          ) : (
            <IdeSideView side={side} />
          )}
        </AppShellMain>
        <IdeTabs />
      </>
    )

  return (
    <>
      <IdeRail />
      <IdeSidePanel />
      <AppShellMain>
        <AppShellContent className="flex flex-col overflow-hidden">
          <ResizablePanelGroup
            orientation="vertical"
            className="min-h-0 flex-1"
          >
            <ResizablePanel id="ide-editors" minSize={160}>
              <IdeEditors />
            </ResizablePanel>
            {bottom.isOpen && (
              <>
                <ResizableHandle aria-label="Resize the panel" />
                <ResizablePanel id="ide-bottom" defaultSize={220} minSize={112}>
                  <IdeBottomPanel />
                </ResizablePanel>
              </>
            )}
          </ResizablePanelGroup>
        </AppShellContent>
      </AppShellMain>
      <IdeStatusBar />
    </>
  )
}

export default function IdePage() {
  const ide = useIde({ notify: notifyIde })
  const [isSearching, setSearching] = React.useState(false)
  return (
    <IdeContext value={ide}>
      <AppShell
        storageKey="ide-01"
        // The rail is all there is of the sidebar.
        open={false}
        shortcut={null}
        minMainWidth={400}
        titlebar={<IdeTitlebar onSearch={() => setSearching(true)} />}
      >
        <Workspace />
        <IdeCommandMenu isOpen={isSearching} onOpenChange={setSearching} />
      </AppShell>
    </IdeContext>
  )
}
