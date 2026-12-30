import * as React from "react"
import { View } from "react-native"

import {
  useSaas,
  useSaasQuery,
} from "@/registry/bases/__base__/blocks/saas-01/hooks/use-saas"
import { getChangedFiles } from "@/registry/bases/__base__/blocks/saas-01/lib/saas-commands"
import { getFileTree } from "@/registry/bases/__base__/blocks/saas-01/lib/saas-file-tree"
import { NORTHWIND } from "@/registry/bases/__base__/blocks/saas-01/lib/saas-model"
import { SaasNameDialog } from "@/registry/native/blocks/saas-01/components/saas-dialogs"
import {
  APP_ICONS,
  saasIcons,
} from "@/registry/native/blocks/saas-01/components/saas-icons"
import { SaasWaitingRows } from "@/registry/native/blocks/saas-01/components/saas-loading"
import {
  PersonAvatar,
  SaasIconButton,
  SaasStatusLabel,
} from "@/registry/native/blocks/saas-01/components/saas-parts"
import { notifySaas } from "@/registry/native/blocks/saas-01/lib/saas-notify"
import {
  AppShellPanel,
  AppShellPanelClose,
  AppShellPanelContent,
  AppShellPanelFooter,
  AppShellPanelHeader,
  AppShellPanelTitle,
  useShellPanel,
} from "@/registry/native/ui/app-shell"
import { Button } from "@/registry/native/ui/button"
import { FileTree } from "@/registry/native/ui/file-tree"
import { Skeleton } from "@/registry/native/ui/skeleton"
import { Text } from "@/registry/native/ui/text"

// One view, so its toggle stays in the header: the linked panel can be open too.
const VIEWS = [{ value: "files", label: "Explorer", icon: APP_ICONS.files }]

/** The repository beside the editor: its files, and the fix waiting to merge. */
export function SaasFilesPanel() {
  const store = useSaas()
  const { state, dispatch, open } = store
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
          <SaasIconButton
            label="New file"
            disabled={isLoading}
            onPress={() => setNaming(true)}
          >
            {saasIcons.add}
          </SaasIconButton>
          <AppShellPanelClose />
        </AppShellPanelHeader>
        <AppShellPanelContent>
          {isLoading ? (
            <SaasWaitingRows
              count={9}
              rowClassName="h-11"
              className="px-(--density-8)"
            />
          ) : (
            <FileTree
              accessibilityLabel="acme/web"
              className="px-(--density-8)"
              nodes={tree}
              defaultExpandedIds={["src", "src/export", "src/lib"]}
              selectedIds={state.open.files ? [state.open.files] : []}
              // One tap opens a file; folders only fold.
              onSelectionChange={([id]) => openFile(id)}
              onOpen={({ id }) => openFile(id)}
            />
          )}
        </AppShellPanelContent>
        <AppShellPanelFooter className="border-t border-border">
          <SourceControl store={store} isLoading={isLoading} />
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
function SourceControl({
  store: { state, dispatch, open },
  isLoading,
}: {
  /** From above: a phone's panel draws outside the store's provider. */
  store: ReturnType<typeof useSaas>
  isLoading: boolean
}) {
  const linked = useShellPanel("linked")
  const changed = React.useMemo(
    () => getChangedFiles(state.files),
    [state.files]
  )
  const sum = (key: "added" | "removed") =>
    changed.reduce((total, file) => total + file[key], 0)
  const added = sum("added")
  const removed = sum("removed")

  if (isLoading) return <Skeleton className="h-24.5 flex-1" />

  return (
    <View className="min-w-0 flex-1 gap-(--density-gap-12)">
      <View className="flex-row items-center gap-(--density-gap-8)">
        <PersonAvatar id="daniel" size="sm" />
        <Text
          role="heading"
          aria-level={2}
          weight="medium"
          numberOfLines={1}
          className="min-w-0 flex-1"
        >
          Stream export rows
        </Text>
      </View>
      <View className="flex-row flex-wrap items-center justify-between gap-(--density-gap-8)">
        <SaasStatusLabel
          status={{
            tone: "done",
            label: state.isMerged ? "Merged into main" : "212 tests pass",
          }}
        />
        {changed.length > 0 ? (
          <View
            accessible
            accessibilityLabel={`${changed.length} files changed, ${added} lines added, ${removed} removed`}
            className="flex-row gap-(--density-6)"
          >
            <Text variant="sm" tone="muted" tabular>
              {changed.length} {changed.length === 1 ? "file" : "files"}
            </Text>
            <Text variant="sm" tone="success" tabular>
              +{added}
            </Text>
            <Text variant="sm" tone="destructive" tabular>
              −{removed}
            </Text>
          </View>
        ) : null}
      </View>
      <View className="flex-row gap-(--density-gap-8)">
        <Button
          variant="secondary"
          size="sm"
          className="shrink-0"
          onPress={() => open("board", NORTHWIND.ticket)}
        >
          {APP_ICONS.board}
          {NORTHWIND.ticket}
        </Button>
        {state.isMerged ? null : (
          <Button
            size="sm"
            className="flex-1"
            onPress={() => {
              dispatch({ type: "merge" })
              notifySaas("Merged. Fix shipped updated 6 other apps", {
                label: "See what changed",
                onClick: () => linked.setOpen(true),
              })
            }}
          >
            Merge fix
          </Button>
        )}
      </View>
    </View>
  )
}
