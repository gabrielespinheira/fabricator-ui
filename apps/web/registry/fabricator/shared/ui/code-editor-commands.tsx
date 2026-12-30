"use client"

// The command menu: every command the editor has, searched by name. It loads
// the first time it's opened, so an editor with one costs nothing more.

import type { CodeEditorMenuCommand } from "@/registry/bases/__base__/lib/code-editor-types"
import { useCodeEditor } from "@/registry/bases/__base__/ui/code-editor-context"
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandShortcut,
} from "@/registry/bases/__base__/ui/command"

function CodeEditorCommandMenu({
  commands = [],
  open,
  onOpenChange,
}: {
  commands?: readonly CodeEditorMenuCommand[]
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const { engine } = useCodeEditor()
  if (!engine) return null
  const pick = (run: () => void) => {
    // What it opens, a find bar or a dialog of the app's, takes focus after.
    onOpenChange(false)
    engine.focus()
    run()
  }
  return (
    <CommandDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Editor commands"
      description="Search for a command to run."
    >
      <Command>
        <CommandInput placeholder="Search commands" />
        <CommandList>
          <CommandEmpty>No commands found.</CommandEmpty>
          {commands.length > 0 ? (
            <CommandGroup>
              {commands.map(({ label, keys, run }) => (
                <CommandItem key={label} onSelect={() => pick(run)}>
                  <span className="min-w-0 truncate">{label}</span>
                  {keys ? <CommandShortcut keys={keys} /> : null}
                </CommandItem>
              ))}
            </CommandGroup>
          ) : null}
          <CommandGroup>
            {engine.getCommands().map(({ id, label, keys }) => (
              <CommandItem key={id} onSelect={() => pick(() => engine.run(id))}>
                <span className="min-w-0 truncate">{label}</span>
                {keys ? <CommandShortcut keys={keys} /> : null}
              </CommandItem>
            ))}
          </CommandGroup>
        </CommandList>
      </Command>
    </CommandDialog>
  )
}

export default CodeEditorCommandMenu
