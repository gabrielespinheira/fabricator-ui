"use client"

import * as React from "react"

import { SaasNameDialog } from "@/registry/bases/__base__/blocks/saas-01/components/saas-dialogs"
import { saasIcons } from "@/registry/bases/__base__/blocks/saas-01/components/saas-icons"
import {
  PersonAvatar,
  SaasHeader,
  SaasIconButton,
  SaasLinkButton,
  SaasPanes,
  SaasStatusLabel,
} from "@/registry/bases/__base__/blocks/saas-01/components/saas-parts"
import {
  notifySaas,
  useSaas,
} from "@/registry/bases/__base__/blocks/saas-01/hooks/use-saas"
import { getFileTree } from "@/registry/bases/__base__/blocks/saas-01/lib/saas-file-tree"
import {
  getDiffLines,
  getFileName,
  NORTHWIND,
  type SaasFile,
} from "@/registry/bases/__base__/blocks/saas-01/lib/saas-model"
import {
  AppShellContent,
  useShellPanel,
} from "@/registry/bases/__base__/ui/app-shell"
import { Button } from "@/registry/bases/__base__/ui/button"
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
import { FileTree, FileTreeIcon } from "@/registry/bases/__base__/ui/file-tree"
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

/** The repository: files on the right, and the open one to edit or review. */
export default function SaasFiles() {
  const { state, dispatch, open } = useSaas()
  const linked = useShellPanel("linked")
  const [isNaming, setNaming] = React.useState(false)
  const [view, setView] = React.useState<"edit" | "changes">("edit")
  const [hasTerminal, setTerminal] = React.useState(true)
  const [savedPath, setSavedPath] = React.useState<string>()

  const openPath = state.open.files
  const tabs = useTabStripState({
    defaultState: {
      tabs: [NORTHWIND.file, "src/export/csv.ts", "src/export/export.test.ts"],
      pinned: [],
      recent: [NORTHWIND.file],
      preview: null,
      closed: [],
    },
  })
  // A link from another app opens the file here too.
  const { open: openTab, activeId } = tabs
  React.useEffect(() => {
    if (openPath) openTab(openPath)
  }, [openPath, openTab])

  const file = state.files.find(({ path }) => path === activeId)
  const tree = React.useMemo(() => getFileTree(state.files), [state.files])
  const hasChanges = file !== undefined && file.main !== file.saved

  const save = ({ path }: SaasFile) => {
    dispatch({ type: "file-save", path })
    setSavedPath(path)
    setTerminal(true)
  }

  const merge = () => {
    dispatch({ type: "merge" })
    setView("edit")
    notifySaas("Merged. Fix shipped updated 6 other apps", {
      label: "See what changed",
      onClick: () => linked.setOpen(true),
    })
  }

  return (
    <>
      <SaasHeader
        title="Files"
        detail={file ? getFileName(file.path) : "Files"}
      >
        {hasChanges && (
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
        <SaasIconButton label="New file" onClick={() => setNaming(true)}>
          {saasIcons.add}
        </SaasIconButton>
      </SaasHeader>
      <AppShellContent className="flex overflow-hidden">
        <SaasPanes
          listLabel="Explorer"
          listWidth="w-64"
          side="end"
          list={
            <div className="flex min-h-0 flex-1 flex-col gap-(--density-gap-16) overflow-y-auto pb-(--density-gap-16)">
              <FileTree
                aria-label="acme/web"
                className="px-(--density-8)"
                nodes={tree}
                defaultExpandedIds={["src", "src/export", "src/lib"]}
                selectedIds={file ? [file.path] : []}
                onOpen={({ id }) => open("files", id)}
              />
              <SourceControl onMerge={merge} />
            </div>
          }
        >
          {tabs.state.tabs.length > 0 && (
            <TabStrip
              {...tabs.stripProps}
              onValueChange={(path) => {
                tabs.activate(path)
                open("files", path)
              }}
              panelId={PANEL_ID}
            >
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
          <div
            id={PANEL_ID}
            role={file ? "tabpanel" : undefined}
            aria-label={file && getFileName(file.path)}
            className="flex min-h-0 flex-1 flex-col"
          >
            {!file ? (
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
                {hasTerminal && (
                  <Terminal
                    savedPath={savedPath}
                    onClose={() => setTerminal(false)}
                  />
                )}
                <CodeEditorStatus>
                  <span className="flex items-center gap-(--density-4) whitespace-nowrap [&_svg]:size-(--density-icon-14)">
                    {saasIcons.branch}
                    {state.isMerged ? "main" : "fix/stream-export"}
                  </span>
                  {!hasTerminal && (
                    <button
                      type="button"
                      className="rounded-(--radius-mark) outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                      onClick={() => setTerminal(true)}
                    >
                      Show terminal
                    </button>
                  )}
                </CodeEditorStatus>
              </CodeEditor>
            )}
          </div>
        </SaasPanes>
      </AppShellContent>
      <SaasNameDialog
        isOpen={isNaming}
        onOpenChange={setNaming}
        title="New file"
        label="Path"
        placeholder="src/export/format.ts"
        submitLabel="Create file"
        onSubmit={(name) => {
          const path = name.replace(/^\/+|\/+$/g, "")
          if (state.files.some((entry) => entry.path === path))
            return "That file is already here"
          dispatch({ type: "file-add", path })
          return undefined
        }}
      />
    </>
  )
}

function SourceControl({ onMerge }: { onMerge: () => void }) {
  const { state } = useSaas()
  const sectionRef = React.useRef<HTMLElement>(null)

  return (
    <section
      ref={sectionRef}
      tabIndex={-1}
      aria-labelledby="saas-source-control"
      className="mx-(--density-8) flex flex-col gap-(--density-gap-12) rounded-(--radius-surface) bg-muted p-(--density-12) outline-none"
    >
      <h2
        id="saas-source-control"
        className="text-(length:--type-sm-size) leading-(--type-sm-leading) text-muted-foreground"
      >
        Source control
      </h2>
      <div className="flex items-center gap-(--density-8)">
        <PersonAvatar id="daniel" size="sm" />
        <span className="min-w-0 truncate font-medium">Stream export rows</span>
      </div>
      <SaasStatusLabel
        status={{
          tone: "done",
          label: state.isMerged ? "Merged into main" : "212 tests pass",
        }}
      />
      {!state.isMerged && (
        <Button
          size="sm"
          onClick={() => {
            // The button leaves with the merge, so focus moves to its section.
            sectionRef.current?.focus()
            onMerge()
          }}
        >
          {saasIcons.merge}
          Merge fix
        </Button>
      )}
      <SaasLinkButton
        link={{
          app: "board",
          recordId: NORTHWIND.ticket,
          title: NORTHWIND.ticket,
          detail: "Ticket",
        }}
      />
    </section>
  )
}

/** The last test run. Every save runs the tests again. */
function Terminal({
  savedPath,
  onClose,
}: {
  savedPath: string | undefined
  onClose: () => void
}) {
  return (
    <section
      aria-label="Terminal"
      className="shrink-0 bg-muted px-(--density-16) pt-(--density-8) pb-(--density-12)"
    >
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-(--density-6) text-(length:--type-sm-size) leading-(--type-sm-leading) font-medium [&_svg]:size-(--density-icon-14)">
          {saasIcons.terminal}
          Terminal
        </h2>
        <SaasIconButton label="Close terminal" onClick={onClose}>
          {saasIcons.close}
        </SaasIconButton>
      </div>
      <div className="overflow-x-auto font-mono text-(length:--type-sm-size) leading-(--type-sm-leading) whitespace-pre">
        <p>
          <span className="text-success-text">~/acme/web</span> bun test
        </p>
        {["export.test.ts", "csv.test.ts"].map((name) => (
          <p key={name}>
            <span className="text-success-text">✓</span> {name}
          </p>
        ))}
        <p className="mt-(--density-8)" role="status">
          <span className="text-success-text">212 pass</span> 0 fail
          {savedPath && (
            <span className="text-muted-foreground">
              {"  "}Ran again after saving {getFileName(savedPath)}
            </span>
          )}
        </p>
      </div>
    </section>
  )
}
