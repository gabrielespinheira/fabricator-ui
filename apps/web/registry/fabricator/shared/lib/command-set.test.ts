import { describe, expect, mock, test } from "bun:test"

import {
  canRunCommand,
  checkShortcuts,
  type Command,
  type CommandChanges,
  CommandError,
  findCommand,
  findShortcutCommand,
  getShortcutKeys,
  getSurfaceCommands,
  groupCommands,
  resolveCommands,
  runCommand,
  ShortcutError,
} from "./command-set"

type Context = { ids: readonly string[]; next?: string }

const saved = mock((_ids: readonly string[], _next?: string) => {})

const defaults: Command<Context>[] = [
  {
    id: "open",
    label: "Open",
    shortcut: "enter",
    surfaces: ["menu"],
    group: "item",
    run: ({ ids }) => saved(ids),
  },
  {
    id: "delete",
    label: "Delete",
    shortcut: ["delete", "backspace"],
    surfaces: ["menu", "bar"],
    group: "delete",
    variant: "destructive",
    run: ({ ids, next }) => saved(ids, next),
  },
  {
    id: "color",
    label: "Colour",
    surfaces: ["menu"],
    items: [
      { id: "red", label: "Red", run: ({ ids }) => saved(ids, "red") },
      { id: "blue", label: "Blue", run: ({ ids }) => saved(ids, "blue") },
    ],
  },
]

const context: Context = { ids: ["a", "b"] }
const resolve = (commands?: CommandChanges<Context>) =>
  resolveCommands<Context, Command<Context>>(defaults, commands)
const run = (
  commands: CommandChanges<Context> | undefined,
  id: string,
  onSkip?: () => void
) => {
  saved.mockClear()
  const list = resolve(commands)
  return runCommand(findCommand(list, id, context), context, { onSkip })
}
const menuIds = (commands?: CommandChanges<Context>) =>
  getSurfaceCommands(resolve(commands), "menu", context).map(({ id }) => id)

describe("changing the list by id", () => {
  test("leaves the defaults alone when nothing is asked", () => {
    expect(resolve()).toBe(defaults)
  })

  test("turns one off everywhere", () => {
    const commands = { delete: false } as const
    expect(menuIds(commands)).toEqual(["open", "color"])
    expect(run(commands, "delete")).toBe(false)
    expect(
      findShortcutCommand(
        resolve(commands),
        {
          key: "Delete",
          metaKey: false,
          ctrlKey: false,
          altKey: false,
          shiftKey: false,
        },
        context,
        { isMac: true }
      )
    ).toBeUndefined()
  })

  test("changes part of one and keeps the rest", () => {
    const list = resolve({ delete: { label: "Cancel booking" } })
    const [view] = getSurfaceCommands(list, "bar", context)
    expect(view).toMatchObject({
      label: "Cancel booking",
      shortcut: "delete",
      variant: "destructive",
    })
    run({ delete: { label: "Cancel booking" } }, "delete")
    expect(saved).toHaveBeenCalledWith(["a", "b"], undefined)
  })

  test("reaches inside a menu of commands", () => {
    const list = resolve({ red: false, blue: { label: "Sky" } })
    const view = getSurfaceCommands(list, "menu", context).at(-1)
    expect(view?.items?.map(({ label }) => label)).toEqual(["Sky"])
  })

  test("adds one, and needs a name for it", () => {
    const added = { archive: { label: "Archive", surfaces: ["menu"] } }
    expect(menuIds(added)).toEqual(["open", "delete", "color", "archive"])
    expect(() => resolve({ archive: { surfaces: ["menu"] } })).toThrow(
      CommandError
    )
  })

  test("a function reorders the whole list", () => {
    expect(menuIds((list) => list.toReversed())).toEqual([
      "color",
      "delete",
      "open",
    ])
  })
})

describe("runDefault", () => {
  test("does what the component would have, with an app's changes", () => {
    run(
      { delete: { run: ({ runDefault }) => runDefault({ next: "later" }) } },
      "delete"
    )
    expect(saved).toHaveBeenCalledWith(["a", "b"], "later")
  })

  test("works in the function form too", () => {
    run(
      (list) =>
        list.map((command) =>
          command.id === "delete"
            ? { ...command, run: ({ runDefault }) => runDefault() }
            : command
        ),
      "delete"
    )
    expect(saved).toHaveBeenCalledTimes(1)
  })

  test("says when nothing came of it, so a grid can put a drop back", async () => {
    const onSkip = mock(() => {})
    run({ delete: { run: () => {} } }, "delete", onSkip)
    expect(onSkip).toHaveBeenCalledTimes(1)

    const later = Promise.withResolvers<boolean>()
    const onSkipLater = mock(() => {})
    run(
      {
        delete: {
          run: async ({ runDefault }) => {
            if (await later.promise) runDefault()
          },
        },
      },
      "delete",
      onSkipLater
    )
    expect(onSkipLater).not.toHaveBeenCalled()
    later.resolve(true)
    await later.promise
    await Promise.resolve()
    await Promise.resolve()
    expect(saved).toHaveBeenCalledTimes(1)
    expect(onSkipLater).not.toHaveBeenCalled()
  })

  test("is skipped when the command can't run", () => {
    const onSkip = mock(() => {})
    expect(run({ delete: { canRun: () => false } }, "delete", onSkip)).toBe(
      false
    )
    expect(onSkip).toHaveBeenCalledTimes(1)
  })
})

describe("rules and lists", () => {
  test("a rule sees every record", () => {
    const canRun = mock(({ ids }: Context) => !ids.includes("b"))
    const list = resolve({ delete: { canRun } })
    expect(canRunCommand(findCommand(list, "delete", context), context)).toBe(
      false
    )
    expect(canRun).toHaveBeenCalledWith(context)
  })

  test("what deletes comes last, whatever was added after it", () => {
    const list = resolve({
      archive: { label: "Archive", surfaces: ["menu"], group: "item" },
    })
    const groups = groupCommands(getSurfaceCommands(list, "menu", context))
    expect(groups.map(({ items }) => items.map(({ id }) => id))).toEqual([
      ["open", "archive"],
      ["color"],
      ["delete"],
    ])
  })

  test("two commands on one key are named", () => {
    expect(() =>
      checkShortcuts(resolve({ open: { shortcut: "backspace" } }))
    ).toThrow(ShortcutError)
  })

  test("a shortcut reads key by key", () => {
    expect(getShortcutKeys("mod+shift+z", { isMac: true })).toEqual([
      "⌘",
      "Shift",
      "Z",
    ])
    expect(getShortcutKeys("mod+shift+z", { isMac: false })).toEqual([
      "Ctrl",
      "Shift",
      "Z",
    ])
    expect(getShortcutKeys("t", { isMac: true })).toEqual(["t"])
    expect(getShortcutKeys("space", { isMac: true })).toEqual(["Space"])
  })
})
