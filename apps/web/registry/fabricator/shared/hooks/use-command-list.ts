"use client"

// A component's commands with an app's changes in them, and the ways to read
// and run them. Properties, Data Table, Kanban and Record View share it; each
// brings its defaults and what its commands are told.
import * as React from "react"

import {
  canRunCommand,
  checkShortcuts,
  type Command,
  type CommandChanges,
  type CommandView,
  findCommand,
  findShortcutCommand,
  getCommandView,
  getSurfaceCommands,
  isApplePlatform,
  isDevelopment,
  type KeyPress,
  resolveCommands,
  type ResolvedCommand,
  runCommand,
  startCommand,
} from "@/registry/bases/__base__/lib/command-set"

type CommandApi<Context, Details> = {
  /** Every command, ours and the app's, in order. `base` is ours unchanged. */
  commands: readonly ResolvedCommand<Context>[]
  /** Runs one; `false` when it's off or can't run now. */
  runCommand(id: string, details?: Details): boolean
  /** Runs one and gives back what it answers, for a button that waits. */
  startCommand(id: string, details?: Details): unknown
  /** Whether it's on and can run now, as a drag asks before it starts. */
  canRunCommand(id: string, details?: Details): boolean
  /** One command as a button shows it; none when it's off. */
  getCommand(id: string, details?: Details): CommandView | undefined
  /** What a menu or a bar offers. */
  getCommands(surface: string, details?: Details): CommandView[]
  /** Runs the command on a key; its id, or nothing when no command took it. */
  runShortcut(press: KeyPress, details?: Details): string | undefined
}

function useCommandList<Context extends object, Details extends object>(
  /** Kept while nothing in them changes. */
  defaults: readonly Command<Context>[],
  commands: CommandChanges<Context> | undefined,
  toContext: (details?: Details) => Context
): CommandApi<Context, Details> {
  const list = React.useMemo(() => {
    const resolved = resolveCommands<Context, Command<Context>>(
      defaults,
      commands
    )
    if (isDevelopment()) checkShortcuts(resolved)
    return resolved
  }, [commands, defaults])
  // A handler kept from an older render still runs the latest commands.
  const latest = React.useRef({ list, toContext })
  React.useLayoutEffect(() => {
    latest.current = { list, toContext }
  })
  return {
    commands: list,
    runCommand: (id, details) => {
      const state = latest.current
      const context = state.toContext(details)
      return runCommand(findCommand(state.list, id, context), context)
    },
    startCommand: (id, details) => {
      const state = latest.current
      const context = state.toContext(details)
      const command = findCommand(state.list, id, context)
      return command && canRunCommand(command, context)
        ? startCommand<Context, Command<Context>>(command, context)
        : undefined
    },
    canRunCommand: (id, details) => {
      const context = toContext(details)
      return canRunCommand(findCommand(list, id, context), context)
    },
    getCommand: (id, details) => {
      const context = toContext(details)
      const command = findCommand(list, id, context)
      return command
        ? (getCommandView(command, context) ?? undefined)
        : undefined
    },
    getCommands: (surface, details) =>
      getSurfaceCommands(list, surface, toContext(details)),
    runShortcut: (press, details) => {
      const state = latest.current
      const context = state.toContext(details)
      const command = findShortcutCommand(state.list, press, context, {
        isMac: isApplePlatform(),
      })
      return runCommand(command, context) ? command?.id : undefined
    },
  }
}

export { useCommandList, type CommandApi }
