import * as React from "react"
import { View } from "react-native"
import { KeyboardAvoidingView } from "react-native-keyboard-controller"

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
import { getLanguageFromFilename } from "@/registry/fabricator/shared/lib/syntax-highlight-model"
import { saasIcons } from "@/registry/native/blocks/saas-01/components/saas-icons"
import { SaasWaiting } from "@/registry/native/blocks/saas-01/components/saas-loading"
import {
  SaasHeader,
  SaasIcon,
  SaasIconButton,
  SaasPage,
} from "@/registry/native/blocks/saas-01/components/saas-parts"
import { SaasTerminal } from "@/registry/native/blocks/saas-01/components/saas-terminal"
import {
  AppShellPanelTrigger,
  useAppShell,
} from "@/registry/native/ui/app-shell"
import {
  CodeEditor,
  CodeEditorContent,
  CodeEditorFind,
  CodeEditorKeyboardBar,
  CodeEditorMinimap,
  CodeEditorStatus,
} from "@/registry/native/ui/code-editor"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/registry/native/ui/empty"
import { FileDiffContent, FileDiffStats } from "@/registry/native/ui/file-diff"
import { FileTreeIcon } from "@/registry/native/ui/file-tree"
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/registry/native/ui/resizable"
import { Skeleton } from "@/registry/native/ui/skeleton"
import {
  TabStrip,
  TabStripList,
  TabStripOverflow,
  TabStripTab,
  useTabStripState,
} from "@/registry/native/ui/tab-strip"
import { Text, TextStyle } from "@/registry/native/ui/text"
import { ToggleGroup, ToggleGroupItem } from "@/registry/native/ui/toggle-group"

/** The open files, one to edit or review, over a terminal. */
export function SaasFiles() {
  const { state, dispatch, open } = useSaas()
  const { isLoading } = useSaasQuery("files")
  const { size } = useAppShell()
  const terminal = useSaasTerminal()
  const [view, setView] = React.useState<"edit" | "changes">("edit")
  // Open where there is room for it, until someone says otherwise.
  const [terminalChoice, setTerminalOpen] = React.useState<boolean>()
  const isTerminalOpen = terminalChoice ?? size !== "phone"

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
        {hasChanges && !isLoading ? (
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
        ) : null}
        <SaasIconButton
          label="Terminal"
          variant={isTerminalOpen ? "secondary" : "ghost"}
          accessibilityState={{ selected: isTerminalOpen }}
          onPress={() => setTerminalOpen(!isTerminalOpen)}
        >
          {saasIcons.terminal}
        </SaasIconButton>
        <AppShellPanelTrigger panel="files" view="files" />
      </SaasHeader>
      {tabs.state.tabs.length > 0 ? (
        <TabStrip {...tabs.stripProps}>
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
      ) : null}
      <SaasPage>
        <KeyboardAvoidingView
          behavior="padding"
          automaticOffset
          style={{ flex: 1, minHeight: 0 }}
        >
          <ResizablePanelGroup
            orientation="vertical"
            className="min-h-0 flex-1"
          >
            <ResizablePanel id="editor" minSize={160}>
              {isLoading ? (
                <SaasWaiting className="min-h-0 flex-1 p-(--density-16)">
                  <Skeleton className="flex-1" />
                </SaasWaiting>
              ) : !file ? (
                <Empty className="flex-1">
                  <EmptyHeader>
                    <EmptyTitle>No file open</EmptyTitle>
                    <EmptyDescription>
                      Pick one in the explorer.
                    </EmptyDescription>
                  </EmptyHeader>
                </Empty>
              ) : view === "changes" && hasChanges ? (
                <FileChanges file={file} />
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
                  className="bg-app-shell-main min-h-0 flex-1 rounded-none border-0 shadow-none"
                >
                  <CodeEditorContent aria-label={getFileName(file.path)}>
                    <CodeEditorFind />
                    {size === "desktop" ? <CodeEditorMinimap /> : null}
                  </CodeEditorContent>
                  <CodeEditorStatus>
                    <TextStyle className="text-muted-foreground">
                      <View className="flex-row items-center gap-(--density-4)">
                        <SaasIcon size={14}>{saasIcons.branch}</SaasIcon>
                        <Text variant="sm" numberOfLines={1}>
                          {terminal.branch}
                        </Text>
                      </View>
                    </TextStyle>
                  </CodeEditorStatus>
                  <CodeEditorKeyboardBar />
                </CodeEditor>
              )}
            </ResizablePanel>
            {isTerminalOpen
              ? [
                  <ResizableHandle
                    key="handle"
                    accessibilityLabel="Resize terminal"
                  />,
                  <ResizablePanel
                    key="terminal"
                    id="terminal"
                    defaultSize={232}
                    minSize={112}
                  >
                    <SaasTerminal
                      terminal={terminal}
                      onClose={() => setTerminalOpen(false)}
                    />
                  </ResizablePanel>,
                ]
              : null}
          </ResizablePanelGroup>
        </KeyboardAvoidingView>
      </SaasPage>
    </>
  )
}

/** What the branch changes in a file, scrolling in the room there is. */
function FileChanges({ file }: { file: SaasFile }) {
  const lines =
    file.main === null
      ? file.saved.split("\n").map((content, index) => ({
          kind: "added" as const,
          content,
          newNumber: index + 1,
        }))
      : getDiffLines(file.main, file.saved)
  return (
    <View className="min-h-0 flex-1 p-(--density-16)">
      <View className="corner-curve shrink overflow-hidden rounded-(--radius-surface) bg-card shadow-surface-2">
        <View className="h-(--density-36) flex-row items-center gap-(--density-8) px-(--density-12)">
          <Text
            variant="sm"
            numberOfLines={1}
            className="min-w-0 flex-1 font-mono"
          >
            {file.path}
          </Text>
          <FileDiffStats
            added={lines.filter(({ kind }) => kind === "added").length}
            removed={lines.filter(({ kind }) => kind === "removed").length}
          />
        </View>
        <FileDiffContent
          lines={lines}
          language={getLanguageFromFilename(file.path) ?? undefined}
          accessibilityLabel={`Changes to ${getFileName(file.path)}`}
          className="max-h-none shrink"
        />
      </View>
    </View>
  )
}
