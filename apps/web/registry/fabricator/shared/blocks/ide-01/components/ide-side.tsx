"use client"

import * as React from "react"

import { IdeChanges } from "@/registry/bases/__base__/blocks/ide-01/components/ide-changes"
import { IdeExplorer } from "@/registry/bases/__base__/blocks/ide-01/components/ide-explorer"
import {
  SIDE_PANEL,
  useSidePanel,
} from "@/registry/bases/__base__/blocks/ide-01/components/ide-parts"
import { IdeSearch } from "@/registry/bases/__base__/blocks/ide-01/components/ide-search"
import type { IdeSide } from "@/registry/bases/__base__/blocks/ide-01/hooks/use-ide"
import { AppShellPanel } from "@/registry/bases/__base__/ui/app-shell"

const VIEWS: Record<IdeSide, React.ComponentType> = {
  files: IdeExplorer,
  search: IdeSearch,
  changes: IdeChanges,
}

const isSide = (view: string | null): view is IdeSide =>
  view !== null && view in VIEWS

/** One of the project's lists, with its own title and actions. */
export function IdeSideView({ side }: { side: IdeSide }) {
  const View = VIEWS[side]
  return <View />
}

/** The column beside the code. The rail picks what's in it. */
export function IdeSidePanel() {
  const { view } = useSidePanel()
  return (
    <AppShellPanel
      id={SIDE_PANEL}
      side="left"
      label="Side bar"
      shortcut="mod+b"
      defaultOpen
      defaultView="files"
      defaultWidth={272}
      minWidth={220}
      maxWidth={480}
      mobile="none"
    >
      <IdeSideView side={isSide(view) ? view : "files"} />
    </AppShellPanel>
  )
}
