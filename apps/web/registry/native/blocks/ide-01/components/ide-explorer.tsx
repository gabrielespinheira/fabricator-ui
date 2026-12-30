import * as React from "react"
import * as Clipboard from "expo-clipboard"
import type { TextInput } from "react-native"
import { View } from "react-native"

import {
  IdeContext,
  useIdeContext,
} from "@/registry/bases/__base__/blocks/ide-01/hooks/use-ide"
import {
  getFileNodes,
  getFolder,
  getName,
  getParents,
  getPathError,
} from "@/registry/bases/__base__/blocks/ide-01/lib/ide-model"
import { isFileTreeFolder } from "@/registry/bases/__base__/lib/file-tree-model"
import { ideIcons } from "@/registry/native/blocks/ide-01/components/ide-icons"
import {
  IdeIconButton,
  IdeListSkeleton,
  IdeSideFrame,
  notifyIde,
} from "@/registry/native/blocks/ide-01/components/ide-parts"
import { useAppShell } from "@/registry/native/ui/app-shell"
import { Button } from "@/registry/native/ui/button"
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuGroup,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "@/registry/native/ui/context-menu"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/registry/native/ui/dialog"
import { Field, FieldError, FieldLabel } from "@/registry/native/ui/field"
import { FileTree, type FileTreeNode } from "@/registry/native/ui/file-tree"
import { Input } from "@/registry/native/ui/input"

export type IdeNaming =
  { kind: "new"; folder: string } | { kind: "rename"; path: string }

/** Names a new file, or gives one another name. */
export function IdeNameDialog({
  naming,
  isOpen,
  onOpenChange,
}: {
  naming: IdeNaming
  isOpen: boolean
  onOpenChange: (isOpen: boolean) => void
}) {
  const ide = useIdeContext()
  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent>
        {/* A dialog is drawn outside the app, so it takes the project along. */}
        <IdeContext value={ide}>
          <IdeNameForm naming={naming} onDone={() => onOpenChange(false)} />
        </IdeContext>
      </DialogContent>
    </Dialog>
  )
}

function IdeNameForm({
  naming,
  onDone,
}: {
  naming: IdeNaming
  onDone: () => void
}) {
  const { createFile, files, renameFile } = useIdeContext()
  const isNew = naming.kind === "new"
  const [path, setPath] = React.useState(
    isNew ? (naming.folder ? `${naming.folder}/` : "") : naming.path
  )
  const [error, setError] = React.useState<string | null>(null)
  const inputRef = React.useRef<React.ComponentRef<typeof TextInput>>(null)
  // The name is what changes, so it's what's selected; not its folder or kind.
  const selectName = () => {
    const from = getFolder(path).length
    const dot = path.lastIndexOf(".")
    inputRef.current?.setSelection(
      from === 0 ? 0 : from + 1,
      dot > from ? dot : path.length
    )
  }
  const send = () => {
    const next = path.trim()
    if (!isNew && next === naming.path) return onDone()
    const reason = getPathError(next, files)
    setError(reason)
    if (reason) return inputRef.current?.focus()
    if (isNew) createFile(next)
    else renameFile(naming.path, next)
    onDone()
  }
  return (
    <>
      <DialogHeader>
        <DialogTitle>
          {isNew ? "New file" : `Rename ${getName(naming.path)}`}
        </DialogTitle>
        <DialogDescription>
          {isNew
            ? "Folders in its path are made with it."
            : "Another folder in its path moves it there."}
        </DialogDescription>
      </DialogHeader>
      <Field data-invalid={error !== null}>
        <FieldLabel>Path</FieldLabel>
        <Input
          ref={inputRef}
          accessibilityLabel="Path"
          autoFocus
          autoCapitalize="none"
          autoComplete="off"
          autoCorrect={false}
          spellCheck={false}
          returnKeyType="done"
          submitBehavior="submit"
          placeholder="src/lib/tax.ts"
          aria-invalid={error !== null}
          className="font-mono"
          value={path}
          onFocus={selectName}
          onChangeText={(next) => {
            setPath(next)
            setError(null)
          }}
          onSubmitEditing={send}
        />
        {error ? <FieldError>{error}</FieldError> : null}
      </Field>
      <DialogFooter>
        <Button variant="outline" onPress={onDone}>
          Cancel
        </Button>
        <Button onPress={send}>{isNew ? "Create" : "Rename"}</Button>
      </DialogFooter>
    </>
  )
}

/** Which dialog is up, kept after it closes so its words don't change first. */
export function useNaming() {
  const [naming, setNaming] = React.useState<IdeNaming>({
    kind: "new",
    folder: "",
  })
  const [isOpen, setOpen] = React.useState(false)
  return {
    ask: (next: IdeNaming) => {
      setNaming(next)
      setOpen(true)
    },
    dialog: (
      <IdeNameDialog naming={naming} isOpen={isOpen} onOpenChange={setOpen} />
    ),
  }
}

export async function copyPath(path: string) {
  try {
    await Clipboard.setStringAsync(path)
    notifyIde("Path copied")
  } catch {
    notifyIde("The path couldn’t be copied.")
  }
}

/** The project's files, with what changed marked on each. */
export function IdeExplorer() {
  const { files, openFile, project, removeFile, status, tabs } = useIdeContext()
  const { size } = useAppShell()
  const naming = useNaming()
  const activePath = tabs.active?.path
  const [selected, setSelected] = React.useState(activePath)
  const [expanded, setExpanded] = React.useState<readonly string[]>(() =>
    activePath ? getParents(activePath) : []
  )
  const frameRef = React.useRef<React.ComponentRef<typeof View>>(null)
  /** What was held down, and where: its menu opens there. */
  const [held, setHeld] = React.useState<{
    node: FileTreeNode
    left: number
    top: number
  } | null>(null)
  const [isMenuOpen, setMenuOpen] = React.useState(false)
  const nodes = React.useMemo(() => getFileNodes(files), [files])

  // The file in front is the one marked, whichever way it got there.
  const [shown, setShown] = React.useState(activePath)
  if (activePath !== shown) {
    setShown(activePath)
    setSelected(activePath)
    if (activePath)
      setExpanded((current) => [
        ...new Set([...current, ...getParents(activePath)]),
      ])
  }

  const node = held?.node
  const isFile = node !== undefined && !isFileTreeFolder(node)
  return (
    <IdeSideFrame
      // Wider screens have the project's name in the title bar.
      title={(size === "phone" && project?.name) || "Files"}
      actions={
        <>
          <IdeIconButton
            label="New file"
            onPress={() =>
              naming.ask({
                kind: "new",
                folder: activePath ? getFolder(activePath) : "",
              })
            }
          >
            {ideIcons.newFile}
          </IdeIconButton>
          <IdeIconButton label="Fold folders" onPress={() => setExpanded([])}>
            {ideIcons.collapse}
          </IdeIconButton>
        </>
      }
    >
      {status !== "ready" ? (
        <IdeListSkeleton />
      ) : (
        <View
          ref={frameRef}
          collapsable={false}
          className="px-(--density-8) pb-(--density-16)"
        >
          <FileTree
            aria-label="Files"
            nodes={nodes}
            selectedIds={selected ? [selected] : []}
            onSelectionChange={([id]) => {
              setSelected(id)
              if (id && files.some(({ path, exists }) => exists && path === id))
                openFile(id, { isPreview: true })
            }}
            expandedIds={expanded}
            onExpandedChange={setExpanded}
            onOpen={({ id }) => openFile(id)}
            onNodeContextMenu={(next, { nativeEvent }) =>
              frameRef.current?.measureInWindow((x, y) => {
                setHeld({
                  node: next,
                  left: nativeEvent.pageX - x,
                  top: nativeEvent.pageY - y,
                })
                setMenuOpen(true)
              })
            }
            onDelete={(removed) => {
              for (const { id } of removed) removeFile(id)
            }}
          />
          <ContextMenu
            open={isMenuOpen}
            onOpenChange={setMenuOpen}
            className="absolute"
            style={{ left: held?.left ?? 0, top: held?.top ?? 0 }}
            pointerEvents="none"
          >
            <ContextMenuTrigger
              accessible={false}
              collapsable={false}
              className="size-px"
            />
            <ContextMenuContent>
              {isFile ? (
                <>
                  <ContextMenuGroup>
                    <ContextMenuItem onPress={() => openFile(node.id)}>
                      Open
                    </ContextMenuItem>
                    {size === "phone" ? null : (
                      <ContextMenuItem
                        onPress={() => openFile(node.id, { isBeside: true })}
                      >
                        Open to the side
                      </ContextMenuItem>
                    )}
                  </ContextMenuGroup>
                  <ContextMenuSeparator />
                </>
              ) : null}
              <ContextMenuGroup>
                <ContextMenuItem
                  onPress={() =>
                    naming.ask({
                      kind: "new",
                      folder: !node
                        ? ""
                        : isFile
                          ? getFolder(node.id)
                          : node.id,
                    })
                  }
                >
                  New file
                </ContextMenuItem>
                {node ? (
                  <ContextMenuItem onPress={() => void copyPath(node.id)}>
                    Copy path
                  </ContextMenuItem>
                ) : null}
              </ContextMenuGroup>
              {isFile ? (
                <>
                  <ContextMenuSeparator />
                  <ContextMenuGroup>
                    <ContextMenuItem
                      onPress={() =>
                        naming.ask({ kind: "rename", path: node.id })
                      }
                    >
                      Rename
                    </ContextMenuItem>
                    <ContextMenuItem
                      variant="destructive"
                      onPress={() => removeFile(node.id)}
                    >
                      Delete
                    </ContextMenuItem>
                  </ContextMenuGroup>
                </>
              ) : null}
            </ContextMenuContent>
          </ContextMenu>
        </View>
      )}
      {naming.dialog}
    </IdeSideFrame>
  )
}
