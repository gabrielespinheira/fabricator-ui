"use client"

import * as React from "react"

import { saasIcons } from "@/registry/bases/__base__/blocks/saas-01/components/saas-icons"
import { SaasWaiting } from "@/registry/bases/__base__/blocks/saas-01/components/saas-loading"
import {
  SaasHeader,
  SaasIconButton,
} from "@/registry/bases/__base__/blocks/saas-01/components/saas-parts"
import { SaasTerminal } from "@/registry/bases/__base__/blocks/saas-01/components/saas-terminal"
import {
  useSaas,
  useSaasQuery,
} from "@/registry/bases/__base__/blocks/saas-01/hooks/use-saas"
import { useSaasTerminal } from "@/registry/bases/__base__/blocks/saas-01/hooks/use-saas-terminal"
import { TEST_COMMAND } from "@/registry/bases/__base__/blocks/saas-01/lib/saas-commands"
import {
  getDiffLines,
  getFileName,
  NORTHWIND,
  type SaasFile,
} from "@/registry/bases/__base__/blocks/saas-01/lib/saas-model"
import {
  AppShellContent,
  AppShellPanelTrigger,
  useAppShell,
  useShellShortcut,
} from "@/registry/bases/__base__/ui/app-shell"
import {
  CodeEditor,
  CodeEditorContent,
  CodeEditorFind,
  CodeEditorMinimap,
  CodeEditorStatus,
} from "@/registry/bases/__base__/ui/code-editor"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/registry/bases/__base__/ui/empty"
import { FileDiff } from "@/registry/bases/__base__/ui/file-diff"
import { FileTreeIcon } from "@/registry/bases/__base__/ui/file-tree"
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/registry/bases/__base__/ui/resizable"
import { Skeleton } from "@/registry/bases/__base__/ui/skeleton"
import {
  TabStrip,
  TabStripList,
  TabStripOverflow,
  TabStripTab,
  useTabStripState,
} from "@/registry/bases/__base__/ui/tab-strip"
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@/registry/bases/__base__/ui/toggle-group"

const PANEL_ID = "saas-files-panel"

/** The open files, one to edit or review, over a terminal. */
export default function SaasFiles() {
  const { state, dispatch, open } = useSaas()
  const { isLoading } = useSaasQuery("files")
  const { size } = useAppShell()
  const terminal = useSaasTerminal()
  const [view, setView] = React.useState<"edit" | "changes">("edit")
  // Open where there is room for it, until someone says otherwise.
  const [terminalChoice, setTerminalOpen] = React.useState<boolean>()
  const isTerminalOpen = terminalChoice ?? size !== "phone"
  useShellShortcut(
    {
      id: "saas.terminal",
      keys: "ctrl+`",
      label: "Terminal",
      allowInInputs: true,
    },
    () => setTerminalOpen(!isTerminalOpen)
  )

  const openPath = state.open.files || NORTHWIND.file
  const tabs = useTabStripState({
    defaultState: {
      tabs: [
        ...new Set([
          NORTHWIND.file,
          "src/export/csv.ts",
          "src/export/export.test.ts",
          openPath,
        ]),
      ],
      pinned: [],
      recent: [openPath],
      preview: null,
      closed: [],
    },
  })
  // The explorer and links from other apps open a tab here, and the tab in
  // front is the one the explorer marks, whichever way it got there.
  const { open: openTab, activeId } = tabs
  const requested = state.open.files
  React.useEffect(() => {
    if (requested) openTab(requested)
  }, [requested, openTab])
  const markActive = React.useEffectEvent((path: string) => {
    if (path !== requested) open("files", path)
  })
  React.useEffect(() => markActive(activeId ?? ""), [activeId])

  const file = state.files.find(({ path }) => path === activeId)
  const hasChanges = file !== undefined && file.main !== file.saved

  const save = ({ path }: SaasFile) => {
    dispatch({ type: "file-save", path })
    terminal.run(TEST_COMMAND)
    setTerminalOpen(true)
  }

  return (
    <>
      <SaasHeader title="Files">
        {hasChanges && !isLoading && (
          <ToggleGroup
            aria-label="View"
            size="sm"
            value={[view]}
            onValueChange={([next]) => {
              if (next === "edit" || next === "changes") setView(next)
            }}
          >
            <ToggleGroupItem value="edit">Edit</ToggleGroupItem>
            <ToggleGroupItem value="changes">Changes</ToggleGroupItem>
          </ToggleGroup>
        )}
        <SaasIconButton
          label="Terminal"
          aria-pressed={isTerminalOpen}
          className="aria-pressed:bg-active aria-pressed:text-foreground"
          onClick={() => setTerminalOpen(!isTerminalOpen)}
        >
          {saasIcons.terminal}
        </SaasIconButton>
        <AppShellPanelTrigger panel="files" view="files" />
      </SaasHeader>
      <AppShellContent className="flex flex-col overflow-hidden">
        {tabs.state.tabs.length > 0 && (
          <TabStrip {...tabs.stripProps} panelId={PANEL_ID}>
            <TabStripList aria-label="Open files">
              {tabs.state.tabs.flatMap((path) => {
                const entry = state.files.find((item) => item.path === path)
                if (!entry) return []
                const name = getFileName(path)
                return (
                  <TabStripTab
                    key={path}
                    value={path}
                    icon={<FileTreeIcon node={{ id: path, name }} />}
                    status={entry.draft === entry.saved ? undefined : "dirty"}
                  >
                    {name}
                  </TabStripTab>
                )
              })}
            </TabStripList>
            <TabStripOverflow />
          </TabStrip>
        )}
        <ResizablePanelGroup orientation="vertical" className="min-h-0 flex-1">
          <ResizablePanel id="editor" minSize={160}>
            <div
              id={PANEL_ID}
              role={file ? "tabpanel" : undefined}
              aria-label={file && getFileName(file.path)}
              className="flex h-full min-h-0 flex-col"
            >
              {isLoading ? (
                <SaasWaiting className="flex min-h-0 flex-1 p-(--density-16)">
                  <Skeleton className="w-full flex-1" />
                </SaasWaiting>
              ) : !file ? (
                <Empty className="flex-1">
                  <EmptyHeader>
                    <EmptyTitle>No file open</EmptyTitle>
                    <EmptyDescription>
                      Pick one in the explorer, or reopen the last with ⌘⇧T.
                    </EmptyDescription>
                  </EmptyHeader>
                </Empty>
              ) : view === "changes" && hasChanges ? (
                <div className="min-h-0 flex-1 overflow-y-auto p-(--density-16)">
                  <FileDiff
                    className="**:data-[slot=file-diff-content]:max-h-none"
                    path={file.path}
                    change={file.main === null ? "added" : "modified"}
                    lines={
                      file.main === null
                        ? file.saved.split("\n").map((content, index) => ({
                            kind: "added" as const,
                            content,
                            newNumber: index + 1,
                          }))
                        : getDiffLines(file.main, file.saved)
                    }
                    collapseOnComplete={false}
                  />
                </div>
              ) : (
                <CodeEditor
                  key={file.path}
                  value={file.draft}
                  original={file.main ?? ""}
                  filename={getFileName(file.path)}
                  onValueChange={(draft) =>
                    dispatch({ type: "file-draft", path: file.path, draft })
                  }
                  onSave={() => save(file)}
                  className="min-h-0 flex-1 rounded-none bg-transparent shadow-none ring-0 [--code-editor-surface:var(--background)] data-focused:ring-0"
                >
                  <CodeEditorContent aria-label={getFileName(file.path)}>
                    <CodeEditorFind />
                    <CodeEditorMinimap className="hidden @5xl/app-shell:block" />
                  </CodeEditorContent>
                  <CodeEditorStatus>
                    <span className="flex items-center gap-(--density-4) whitespace-nowrap [&_svg]:size-(--density-icon-14)">
                      {saasIcons.branch}
                      {terminal.branch}
                    </span>
                  </CodeEditorStatus>
                </CodeEditor>
              )}
            </div>
          </ResizablePanel>
          {isTerminalOpen && (
            <>
              <ResizableHandle aria-label="Resize terminal" />
              <ResizablePanel id="terminal" defaultSize={232} minSize={112}>
                <SaasTerminal
                  terminal={terminal}
                  onClose={() => setTerminalOpen(false)}
                />
              </ResizablePanel>
            </>
          )}
        </ResizablePanelGroup>
      </AppShellContent>
    </>
  )
}
