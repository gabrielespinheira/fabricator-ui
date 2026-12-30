"use client"

import * as React from "react"

import { useNaming } from "@/registry/bases/__base__/blocks/ide-01/components/ide-explorer"
import { useSidePanel } from "@/registry/bases/__base__/blocks/ide-01/components/ide-parts"
import {
  type IdeSide,
  useIdeContext,
} from "@/registry/bases/__base__/blocks/ide-01/hooks/use-ide"
import {
  findByName,
  getFolder,
  getName,
} from "@/registry/bases/__base__/blocks/ide-01/lib/ide-model"
import {
  useAppShell,
  useShellShortcut,
  useShellShortcuts,
} from "@/registry/bases/__base__/ui/app-shell"
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandItemContent,
  CommandItemDescription,
  CommandItemIcon,
  CommandItemTitle,
  CommandList,
  CommandShortcut,
} from "@/registry/bases/__base__/ui/command"
import { FileTreeIcon } from "@/registry/bases/__base__/ui/file-tree"

type IdeCommand = {
  id: string
  label: string
  /** As the shell writes them. The editor's own keys are its own. */
  keys?: string
  run: () => void
}

/** Shows one of the project's lists: in the column, or a phone's page. */
export function useShowSide() {
  const { setSide } = useIdeContext()
  const { size } = useAppShell()
  const { reveal } = useSidePanel()
  return (side: IdeSide) => {
    if (size === "phone") setSide(side)
    else reveal(side)
  }
}

/** Everything the app does by name, and the keys for it. */
function useCommands(askForFile: () => void): IdeCommand[] {
  const {
    ahead,
    bottom,
    hideBottom,
    push,
    runInEditor,
    runTests,
    save,
    saveAll,
    setSettings,
    settings,
    show,
    showBottom,
    tabs,
  } = useIdeContext()
  const showSide = useShowSide()
  const { active } = tabs
  const inFile: IdeCommand[] = active
    ? [
        {
          id: "file.save",
          label: "Save",
          keys: "mod+s",
          run: () => void save([active.path]),
        },
        {
          id: "editor.split",
          label: "Open to the side",
          keys: "mod+\\",
          run: () => show(active, { isBeside: true }),
        },
        {
          id: "editor.find",
          label: "Find in this file",
          run: () => runInEditor("find"),
        },
        {
          id: "editor.replace",
          label: "Replace in this file",
          run: () => runInEditor("replace"),
        },
        {
          id: "editor.line",
          label: "Go to a line",
          run: () => runInEditor("goToLine"),
        },
        {
          id: "editor.comment",
          label: "Comment lines, or uncomment them",
          run: () => runInEditor("toggleComment"),
        },
        {
          id: "editor.fold",
          label: "Fold everything",
          run: () => runInEditor("foldAll"),
        },
        {
          id: "editor.unfold",
          label: "Unfold everything",
          run: () => runInEditor("unfoldAll"),
        },
      ]
    : []
  return [
    {
      id: "side.files",
      label: "Show files",
      keys: "mod+shift+e",
      run: () => showSide("files"),
    },
    {
      id: "side.search",
      label: "Search in files",
      keys: "mod+shift+f",
      run: () => showSide("search"),
    },
    {
      id: "side.changes",
      label: "Show changes",
      keys: "ctrl+shift+g",
      run: () => showSide("changes"),
    },
    {
      id: "bottom.problems",
      label: "Show problems",
      keys: "mod+shift+m",
      run: () => showBottom("problems"),
    },
    {
      id: "bottom.terminal",
      label: "Show the terminal",
      keys: "ctrl+`",
      run: () => showBottom("terminal"),
    },
    {
      id: "bottom.toggle",
      label: bottom.isOpen ? "Hide the panel" : "Show the panel",
      keys: "mod+j",
      run: () => (bottom.isOpen ? hideBottom() : showBottom(bottom.view)),
    },
    { id: "tests.run", label: "Run tests", run: runTests },
    { id: "file.new", label: "New file", run: askForFile },
    {
      id: "file.saveAll",
      label: "Save every file",
      keys: "mod+alt+s",
      run: () => void saveAll(),
    },
    ...(ahead > 0
      ? [{ id: "changes.push", label: "Push", run: () => void push() }]
      : []),
    ...inFile,
    {
      id: "settings.wrap",
      label: settings.isWrapped ? "Don’t wrap long lines" : "Wrap long lines",
      run: () => setSettings({ ...settings, isWrapped: !settings.isWrapped }),
    },
    {
      id: "settings.minimap",
      label: settings.hasMinimap ? "Hide the minimap" : "Show the minimap",
      run: () => setSettings({ ...settings, hasMinimap: !settings.hasMinimap }),
    },
  ]
}

/** A command's keys, answered while the app is open. */
function CommandKeys({ id, label, keys, run }: IdeCommand & { keys: string }) {
  useShellShortcut(
    {
      id,
      keys,
      label,
      allowInInputs: true,
      // The editor answers its own first.
      when: (event) => !event.defaultPrevented,
    },
    run
  )
  return null
}

/** Files and commands by name. `>` leaves only commands, `:12` is a line. */
export function IdeCommandMenu({
  isOpen,
  onOpenChange,
}: {
  isOpen: boolean
  onOpenChange: (isOpen: boolean) => void
}) {
  const { files, openFile, tabs } = useIdeContext()
  const naming = useNaming()
  const { active } = tabs
  const commands = useCommands(() =>
    naming.ask({ kind: "new", folder: active ? getFolder(active.path) : "" })
  )
  const labels = useShellShortcuts()
  const [search, setSearch] = React.useState("")
  const open = (text: string) => {
    setSearch(text)
    onOpenChange(true)
  }
  useShellShortcut(
    {
      id: "menu.files",
      keys: "mod+p",
      label: "Search files",
      allowInInputs: true,
    },
    () => open("")
  )
  useShellShortcut(
    {
      id: "menu.commands",
      keys: "mod+shift+p",
      label: "Search commands",
      allowInInputs: true,
    },
    () => open(">")
  )

  const isCommand = search.startsWith(">")
  const line = /^:(\d+)$/.exec(search)?.[1]
  const typed = search.replace(/^[>:]\s*/, "")
  // Recent files first, while nothing is typed.
  const recent = tabs.strips.flatMap((strip) => strip.recent)
  const order = (path: string) => {
    const at = recent.indexOf(`file:${path}`)
    return at === -1 ? recent.length : at
  }
  const foundFiles = findByName(
    files
      .filter(({ exists }) => exists)
      .sort((a, b) => order(a.path) - order(b.path)),
    typed,
    ({ path }) => path
  )
  const foundCommands = findByName(commands, typed, ({ label }) => label)

  const close = (run: () => void) => {
    onOpenChange(false)
    // After the dialog has given focus back, for one that takes it.
    requestAnimationFrame(run)
  }

  return (
    <>
      {commands.map(({ keys, ...command }) =>
        keys ? <CommandKeys key={command.id} {...command} keys={keys} /> : null
      )}
      <CommandDialog
        open={isOpen}
        onOpenChange={(next) => {
          if (next) setSearch("")
          onOpenChange(next)
        }}
        title="Search files and commands"
        description="Type a file’s name, > for commands or : for a line."
      >
        <Command shouldFilter={false}>
          <CommandInput
            placeholder="A file, > for commands or : for a line"
            value={search}
            onValueChange={setSearch}
          />
          <CommandList>
            <CommandEmpty description="Try part of a file’s name.">
              Nothing by that name
            </CommandEmpty>
            {line && active && (
              <CommandGroup heading={getName(active.path)}>
                <CommandItem
                  value="line"
                  onSelect={() =>
                    close(() =>
                      openFile(active.path, {
                        at: { line: Number(line), column: 1, endColumn: 1 },
                      })
                    )
                  }
                >
                  <CommandItemTitle>Go to line {line}</CommandItemTitle>
                </CommandItem>
              </CommandGroup>
            )}
            {!isCommand && !search.startsWith(":") && foundFiles.length > 0 && (
              <CommandGroup heading="Files">
                {foundFiles.map(({ path }) => (
                  <CommandItem
                    key={path}
                    value={path}
                    onSelect={() => close(() => openFile(path))}
                  >
                    <CommandItemIcon>
                      <FileTreeIcon node={{ id: path, name: getName(path) }} />
                    </CommandItemIcon>
                    <CommandItemContent>
                      <CommandItemTitle>{getName(path)}</CommandItemTitle>
                      {getFolder(path) && (
                        <CommandItemDescription>
                          {getFolder(path)}
                        </CommandItemDescription>
                      )}
                    </CommandItemContent>
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
            {!search.startsWith(":") && foundCommands.length > 0 && (
              <CommandGroup heading="Commands">
                {foundCommands.map(({ id, label, run }) => {
                  const keys = labels.find((entry) => entry.id === id)?.keys
                  return (
                    <CommandItem
                      key={id}
                      value={id}
                      onSelect={() => close(run)}
                    >
                      <CommandItemTitle>{label}</CommandItemTitle>
                      {keys && <CommandShortcut>{keys}</CommandShortcut>}
                    </CommandItem>
                  )
                })}
              </CommandGroup>
            )}
          </CommandList>
        </Command>
      </CommandDialog>
      {naming.dialog}
    </>
  )
}
