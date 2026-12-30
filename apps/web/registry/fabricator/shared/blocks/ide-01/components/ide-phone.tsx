"use client"

import { IdeFileView } from "@/registry/bases/__base__/blocks/ide-01/components/ide-editors"
import {
  copyPath,
  useNaming,
} from "@/registry/bases/__base__/blocks/ide-01/components/ide-explorer"
import { ideIcons } from "@/registry/bases/__base__/blocks/ide-01/components/ide-icons"
import {
  useIdeContext,
  useIdeVersion,
} from "@/registry/bases/__base__/blocks/ide-01/hooks/use-ide"
import {
  getName,
  type IdeTab,
} from "@/registry/bases/__base__/blocks/ide-01/lib/ide-model"
import {
  AppShellBottomBar,
  AppShellContent,
  AppShellHeader,
} from "@/registry/bases/__base__/ui/app-shell"
import {
  BottomNavAction,
  BottomNavGroup,
} from "@/registry/bases/__base__/ui/bottom-nav"
import { Button } from "@/registry/bases/__base__/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/registry/bases/__base__/ui/dropdown-menu"

/** A phone shows one file, or one change to read, over the list it's from. */
export function IdePhoneFile({ tab }: { tab: IdeTab }) {
  const {
    files,
    removeFile,
    runInEditor,
    save,
    setSettings,
    settings,
    stopReading,
  } = useIdeContext()
  const naming = useNaming()
  const { path, view } = tab
  const file = files.find((entry) => entry.path === path)

  return (
    <>
      <AppShellHeader trigger="never" className="ps-(--density-4)">
        <Button
          variant="ghost"
          size="icon"
          aria-label="Back"
          onClick={stopReading}
          className="rtl:[&_svg]:-scale-x-100"
        >
          {ideIcons.back}
        </Button>
        <h1 className="flex min-w-0 flex-1 items-baseline gap-(--density-6) text-(length:--type-base-size) leading-(--type-base-leading) font-semibold">
          <span className="truncate">{getName(path)}</span>
          {view !== "file" && (
            <span className="shrink-0 font-normal text-muted-foreground">
              {view === "staged" ? "staged" : "changes"}
            </span>
          )}
        </h1>
        {file?.isDirty && (
          <Button size="sm" onClick={() => void save([path])}>
            Save
          </Button>
        )}
        <DropdownMenu>
          <DropdownMenuTrigger
            render={<Button variant="ghost" size="icon" aria-label="More" />}
          >
            {ideIcons.more}
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuGroup>
              {view === "file" && (
                <DropdownMenuItem onClick={() => runInEditor("goToLine")}>
                  Go to a line
                </DropdownMenuItem>
              )}
              <DropdownMenuItem
                onClick={() =>
                  setSettings({ ...settings, isWrapped: !settings.isWrapped })
                }
              >
                {settings.isWrapped ? "Don’t wrap lines" : "Wrap lines"}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => void copyPath(path)}>
                Copy path
              </DropdownMenuItem>
            </DropdownMenuGroup>
            {file?.exists && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuGroup>
                  <DropdownMenuItem
                    onClick={() => naming.ask({ kind: "rename", path })}
                  >
                    Rename
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    variant="destructive"
                    onClick={() => {
                      removeFile(path)
                      stopReading()
                    }}
                  >
                    Delete
                  </DropdownMenuItem>
                </DropdownMenuGroup>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </AppShellHeader>
      <AppShellContent className="flex flex-col overflow-hidden">
        <IdeFileView
          key={view === "file" ? "file" : `${view}:${path}`}
          tab={tab}
        />
      </AppShellContent>
      {view === "file" ? (
        <FileActions tab={tab} />
      ) : (
        <ChangeActions path={path} view={view} />
      )}
      {naming.dialog}
    </>
  )
}

function FileActions({ tab: { path } }: { tab: IdeTab }) {
  const { files, project, runInEditor, show } = useIdeContext()
  // Every key can be the first to undo.
  useIdeVersion()
  const document = project?.getDocument(path)
  const file = files.find((entry) => entry.path === path)
  const change = file?.unstaged ? "unstaged" : file?.staged ? "staged" : null
  return (
    <AppShellBottomBar aria-label="File">
      <BottomNavGroup>
        <BottomNavAction
          icon={ideIcons.undo}
          label="Undo"
          disabled={!document?.canUndo}
          onClick={() => document?.undo()}
        />
        <BottomNavAction
          icon={ideIcons.redo}
          label="Redo"
          disabled={!document?.canRedo}
          onClick={() => document?.redo()}
        />
        <BottomNavAction
          icon={ideIcons.search}
          label="Find"
          onClick={() => runInEditor("find")}
        />
        <BottomNavAction
          icon={ideIcons.diff}
          label="Show changes"
          disabled={!change}
          onClick={() => {
            if (change) show({ path, view: change })
          }}
        />
      </BottomNavGroup>
    </AppShellBottomBar>
  )
}

function ChangeActions({
  path,
  view,
}: {
  path: string
  view: "staged" | "unstaged"
}) {
  const { discard, files, show, stage, stopReading, unstage } = useIdeContext()
  const canEdit = files.some((file) => file.path === path && file.exists)
  return (
    <AppShellBottomBar aria-label="Change">
      <BottomNavGroup>
        <BottomNavAction
          icon={ideIcons.code}
          label="Show the file"
          disabled={!canEdit}
          onClick={() => show({ path, view: "file" })}
        />
        {view === "unstaged" && (
          <BottomNavAction
            icon={ideIcons.undo}
            label="Discard"
            onClick={() => {
              discard([path])
              stopReading()
            }}
          />
        )}
      </BottomNavGroup>
      <BottomNavAction
        prominent
        showLabel
        icon={view === "staged" ? ideIcons.unstage : ideIcons.stage}
        label={view === "staged" ? "Unstage" : "Stage"}
        onClick={() => {
          if (view === "staged") unstage([path])
          else stage([path])
          stopReading()
        }}
      />
    </AppShellBottomBar>
  )
}
