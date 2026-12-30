"use client"

import * as React from "react"

import { SaasNameDialog } from "@/registry/bases/__base__/blocks/saas-01/components/saas-dialogs"
import { saasIcons } from "@/registry/bases/__base__/blocks/saas-01/components/saas-icons"
import { SaasWaitingRows } from "@/registry/bases/__base__/blocks/saas-01/components/saas-loading"
import {
  PersonAvatar,
  SaasIconButton,
  SaasLinkButton,
  SaasStatusLabel,
} from "@/registry/bases/__base__/blocks/saas-01/components/saas-parts"
import {
  useSaas,
  useSaasQuery,
} from "@/registry/bases/__base__/blocks/saas-01/hooks/use-saas"
import { getChangedFiles } from "@/registry/bases/__base__/blocks/saas-01/lib/saas-commands"
import { getFileTree } from "@/registry/bases/__base__/blocks/saas-01/lib/saas-file-tree"
import { NORTHWIND } from "@/registry/bases/__base__/blocks/saas-01/lib/saas-model"
import { notifySaas } from "@/registry/bases/__base__/blocks/saas-01/lib/saas-notify"
import {
  AppShellPanel,
  AppShellPanelClose,
  AppShellPanelContent,
  AppShellPanelFooter,
  AppShellPanelHeader,
  AppShellPanelTitle,
  useShellPanel,
} from "@/registry/bases/__base__/ui/app-shell"
import { Button } from "@/registry/bases/__base__/ui/button"
import { Skeleton } from "@/registry/bases/__base__/ui/skeleton"

// The tree is the panel's one heavy part, and Files is the one app with it.
const FileTree = React.lazy(() =>
  import("@/registry/bases/__base__/ui/file-tree").then((module) => ({
    default: module.FileTree,
  }))
)

// One view, so its toggle stays in the header: the linked panel can be open too.
const VIEWS = [{ value: "files", label: "Explorer" }]

/** The repository beside the editor: its files, and the fix waiting to merge. */
export function SaasFilesPanel() {
  const { state, dispatch, open } = useSaas()
  const { isLoading, hasFailed } = useSaasQuery("files")
  const panel = useShellPanel("files")
  const [isNaming, setNaming] = React.useState(false)
  const tree = React.useMemo(() => getFileTree(state.files), [state.files])
  const openFile = (path: string | undefined) => {
    if (!state.files.some((file) => file.path === path)) return
    open("files", path)
    // Where the panel covers the editor, step aside to show it.
    if (panel.isFloating) panel.setOpen(false)
  }
  const rows = (
    <SaasWaitingRows
      count={9}
      rowClassName="h-7.5"
      className="px-(--density-8)"
    />
  )
  // Files says what went wrong, and offers to try again.
  if (hasFailed) return null

  return (
    <>
      <AppShellPanel
        id="files"
        label="Explorer"
        views={VIEWS}
        defaultOpen
        defaultWidth={272}
      >
        <AppShellPanelHeader>
          <AppShellPanelTitle>acme/web</AppShellPanelTitle>
          <div className="flex shrink-0" inert={isLoading}>
            <SaasIconButton label="New file" onClick={() => setNaming(true)}>
              {saasIcons.add}
            </SaasIconButton>
          </div>
          <AppShellPanelClose />
        </AppShellPanelHeader>
        <AppShellPanelContent>
          {isLoading ? (
            rows
          ) : (
            <React.Suspense fallback={rows}>
              <FileTree
                aria-label="acme/web"
                className="px-(--density-8)"
                nodes={tree}
                defaultExpandedIds={["src", "src/export", "src/lib"]}
                selectedIds={state.open.files ? [state.open.files] : []}
                // One click opens a file; folders only fold.
                onSelectionChange={([id]) => openFile(id)}
                onOpen={({ id }) => openFile(id)}
              />
            </React.Suspense>
          )}
        </AppShellPanelContent>
        <AppShellPanelFooter className="border-t">
          <SourceControl isLoading={isLoading} />
        </AppShellPanelFooter>
      </AppShellPanel>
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
          if (panel.isFloating) panel.setOpen(false)
          return undefined
        }}
      />
    </>
  )
}

/** The branch against main: who wrote it, how much changed, and its merge. */
function SourceControl({ isLoading }: { isLoading: boolean }) {
  const { state, dispatch } = useSaas()
  const linked = useShellPanel("linked")
  const sectionRef = React.useRef<HTMLElement>(null)
  const changed = React.useMemo(
    () => getChangedFiles(state.files),
    [state.files]
  )
  const sum = (key: "added" | "removed") =>
    changed.reduce((total, file) => total + file[key], 0)

  if (isLoading) return <Skeleton className="h-24.5 w-full" />

  return (
    <section
      ref={sectionRef}
      tabIndex={-1}
      aria-labelledby="saas-source-control"
      className="flex w-full min-w-0 flex-col gap-(--density-gap-12) outline-none"
    >
      <div className="flex items-center gap-(--density-gap-8)">
        <PersonAvatar id="daniel" size="sm" />
        <h2
          id="saas-source-control"
          className="min-w-0 truncate text-(length:--type-base-size) leading-(--type-base-leading) font-medium"
        >
          Stream export rows
        </h2>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-(--density-gap-8)">
        <SaasStatusLabel
          status={{
            tone: "done",
            label: state.isMerged ? "Merged into main" : "212 tests pass",
          }}
        />
        {changed.length > 0 && (
          <span className="flex gap-(--density-6) text-(length:--type-sm-size) leading-(--type-sm-leading) tabular-nums">
            <span className="text-muted-foreground">
              {changed.length} {changed.length === 1 ? "file" : "files"}
            </span>
            <span className="text-success-text">
              <span className="sr-only">Lines added: </span>+{sum("added")}
            </span>
            <span className="text-destructive-text">
              <span className="sr-only">Lines removed: </span>−{sum("removed")}
            </span>
          </span>
        )}
      </div>
      <div className="flex gap-(--density-gap-8) [&>*]:flex-1">
        <SaasLinkButton
          link={{
            app: "board",
            recordId: NORTHWIND.ticket,
            title: NORTHWIND.ticket,
            detail: "Ticket",
          }}
        />
        {!state.isMerged && (
          <Button
            size="sm"
            onClick={() => {
              // The button leaves with the merge, so focus moves to its section.
              sectionRef.current?.focus()
              dispatch({ type: "merge" })
              notifySaas("Merged. Fix shipped updated 6 other apps", {
                label: "See what changed",
                onClick: () => linked.setOpen(true),
              })
            }}
          >
            {saasIcons.merge}
            Merge fix
          </Button>
        )}
      </div>
    </section>
  )
}
