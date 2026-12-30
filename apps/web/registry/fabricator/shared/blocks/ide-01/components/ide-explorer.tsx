"use client"

import * as React from "react"

import { ideIcons } from "@/registry/bases/__base__/blocks/ide-01/components/ide-icons"
import {
  IdeIconButton,
  IdeListSkeleton,
  IdeSideFrame,
  notifyIde,
} from "@/registry/bases/__base__/blocks/ide-01/components/ide-parts"
import { useIdeContext } from "@/registry/bases/__base__/blocks/ide-01/hooks/use-ide"
import {
  getFileNodes,
  getFolder,
  getName,
  getParents,
  getPathError,
} from "@/registry/bases/__base__/blocks/ide-01/lib/ide-model"
import { isFileTreeFolder } from "@/registry/bases/__base__/lib/file-tree-model"
import { useAppShell } from "@/registry/bases/__base__/ui/app-shell"
import { Button } from "@/registry/bases/__base__/ui/button"
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuGroup,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "@/registry/bases/__base__/ui/context-menu"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/registry/bases/__base__/ui/dialog"
import {
  Field,
  FieldError,
  FieldLabel,
} from "@/registry/bases/__base__/ui/field"
import {
  FileTree,
  type FileTreeNode,
} from "@/registry/bases/__base__/ui/file-tree"
import { Input } from "@/registry/bases/__base__/ui/input"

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
  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <IdeNameForm naming={naming} onDone={() => onOpenChange(false)} />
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
  const inputRef = React.useRef<HTMLInputElement>(null)
  // The name is what changes, so it's what's selected; not its folder or kind.
  const selectName = () => {
    const from = getFolder(path).length
    const dot = path.lastIndexOf(".")
    inputRef.current?.setSelectionRange(
      from === 0 ? 0 : from + 1,
      dot > from ? dot : path.length
    )
  }
  return (
    <form
      className="contents"
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        const next = path.trim()
        if (!isNew && next === naming.path) return onDone()
        const reason = getPathError(next, files)
        setError(reason)
        if (reason) return inputRef.current?.focus()
        if (isNew) createFile(next)
        else renameFile(naming.path, next)
        onDone()
      }}
    >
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
      <Field data-invalid={error ? true : undefined}>
        <FieldLabel htmlFor="ide-path">Path</FieldLabel>
        <Input
          ref={inputRef}
          id="ide-path"
          autoCapitalize="off"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          placeholder="src/lib/tax.ts"
          aria-invalid={error ? true : undefined}
          className="font-mono"
          value={path}
          onFocus={selectName}
          onChange={(event) => {
            setPath(event.target.value)
            setError(null)
          }}
        />
        {error && <FieldError>{error}</FieldError>}
      </Field>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit">{isNew ? "Create" : "Rename"}</Button>
      </DialogFooter>
    </form>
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
    await navigator.clipboard.writeText(path)
    notifyIde("Path copied")
  } catch {
    notifyIde("The browser didn’t allow copying.")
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
  const [node, setNode] = React.useState<FileTreeNode | null>(null)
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

  const isFile = node !== null && !isFileTreeFolder(node)
  return (
    <IdeSideFrame
      // Wider screens have the project's name in the title bar.
      title={(size === "phone" && project?.name) || "Files"}
      actions={
        <>
          <IdeIconButton
            label="New file"
            onClick={() =>
              naming.ask({
                kind: "new",
                folder: activePath ? getFolder(activePath) : "",
              })
            }
          >
            {ideIcons.newFile}
          </IdeIconButton>
          <IdeIconButton label="Fold folders" onClick={() => setExpanded([])}>
            {ideIcons.collapse}
          </IdeIconButton>
        </>
      }
    >
      {status !== "ready" ? (
        <IdeListSkeleton />
      ) : (
        <ContextMenu>
          <ContextMenuTrigger
            render={
              <div className="min-h-full px-(--density-8) pb-(--density-16)" />
            }
            onContextMenu={(event) => {
              // Under the files, it's the project that's pressed.
              if (event.target === event.currentTarget) setNode(null)
            }}
          >
            <FileTree
              aria-label="Files"
              nodes={nodes}
              selectedIds={selected ? [selected] : []}
              onSelectionChange={([id]) => {
                setSelected(id)
                if (
                  id &&
                  files.some(({ path, exists }) => exists && path === id)
                )
                  openFile(id, { isPreview: true })
              }}
              expandedIds={expanded}
              onExpandedChange={setExpanded}
              onOpen={({ id }) => openFile(id)}
              onNodeContextMenu={setNode}
              onDelete={(nodes) => {
                for (const { id } of nodes) removeFile(id)
              }}
            />
          </ContextMenuTrigger>
          <ContextMenuContent>
            {isFile && (
              <>
                <ContextMenuGroup>
                  <ContextMenuItem onClick={() => openFile(node.id)}>
                    Open
                  </ContextMenuItem>
                  <ContextMenuItem
                    onClick={() => openFile(node.id, { isBeside: true })}
                  >
                    Open to the side
                  </ContextMenuItem>
                </ContextMenuGroup>
                <ContextMenuSeparator />
              </>
            )}
            <ContextMenuGroup>
              <ContextMenuItem
                onClick={() =>
                  naming.ask({
                    kind: "new",
                    folder: !node ? "" : isFile ? getFolder(node.id) : node.id,
                  })
                }
              >
                New file
              </ContextMenuItem>
              {node && (
                <ContextMenuItem onClick={() => void copyPath(node.id)}>
                  Copy path
                </ContextMenuItem>
              )}
            </ContextMenuGroup>
            {isFile && (
              <>
                <ContextMenuSeparator />
                <ContextMenuGroup>
                  <ContextMenuItem
                    onClick={() =>
                      naming.ask({ kind: "rename", path: node.id })
                    }
                  >
                    Rename
                  </ContextMenuItem>
                  <ContextMenuItem
                    variant="destructive"
                    onClick={() => removeFile(node.id)}
                  >
                    Delete
                  </ContextMenuItem>
                </ContextMenuGroup>
              </>
            )}
          </ContextMenuContent>
        </ContextMenu>
      )}
      {naming.dialog}
    </IdeSideFrame>
  )
}
