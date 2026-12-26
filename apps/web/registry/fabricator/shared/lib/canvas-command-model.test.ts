import { describe, expect, it } from "vitest"

import {
  type CanvasCommand,
  type CanvasKeyPress,
  CanvasShortcutError,
  checkCanvasShortcuts,
  createDefaultCommands,
  findShortcutCommand,
  flattenCommands,
  formatCanvasShortcut,
  getAriaShortcut,
  getBarSections,
  getSurfaceCommands,
  groupCommands,
  matchCanvasShortcut,
} from "./canvas-command-model"
import {
  type CanvasControllerOptions,
  createCanvasController,
} from "./canvas-controller"
import { CANVAS_LABELS } from "./canvas-labels"

const mac = { isMac: true }
const windows = { isMac: false }

function press(
  key: string,
  modifiers: Partial<Omit<CanvasKeyPress, "key">> = {}
): CanvasKeyPress {
  return {
    key,
    metaKey: false,
    ctrlKey: false,
    shiftKey: false,
    altKey: false,
    ...modifiers,
  }
}

function createCanvas(options: CanvasControllerOptions = {}) {
  return createCanvasController({
    defaultNodes: [
      { id: "a", position: { x: 0, y: 0 }, data: { title: "Start" } },
      { id: "b", position: { x: 300, y: 0 }, data: { title: "End" } },
      {
        id: "g",
        type: "group",
        position: { x: 0, y: 200 },
        data: { label: "Group" },
      },
    ],
    ...options,
  }).api
}

/** Which command a key asks for on a canvas with these nodes selected. */
function getPressed(
  key: CanvasKeyPress,
  platform: { isMac: boolean },
  nodeIds: string[] = ["a"],
  options: CanvasControllerOptions = {}
) {
  const api = createCanvas(options)
  api.select({ nodeIds })
  const context = api.getCommandContext()
  return findShortcutCommand(context.state.commands, key, context, platform)?.id
}

describe("matchCanvasShortcut", () => {
  it("reads mod as ⌘ on a Mac and Ctrl elsewhere", () => {
    expect(
      matchCanvasShortcut(press("z", { metaKey: true }), "mod+z", mac)
    ).toBe(true)
    expect(
      matchCanvasShortcut(press("z", { ctrlKey: true }), "mod+z", mac)
    ).toBe(false)
    expect(
      matchCanvasShortcut(press("z", { ctrlKey: true }), "mod+z", windows)
    ).toBe(true)
  })

  it("wants the modifiers it names and no others", () => {
    const shifted = press("Z", { metaKey: true, shiftKey: true })
    expect(matchCanvasShortcut(shifted, "mod+z", mac)).toBe(false)
    expect(matchCanvasShortcut(shifted, "mod+shift+z", mac)).toBe(true)
  })

  it("knows a letter by its place when the layout types something else", () => {
    // Option on a Mac types å; a Russian layout types я for Z.
    expect(
      matchCanvasShortcut(
        press("å", { code: "KeyA", altKey: true }),
        "alt+a",
        mac
      )
    ).toBe(true)
    expect(
      matchCanvasShortcut(
        press("я", { code: "KeyZ", metaKey: true }),
        "mod+z",
        mac
      )
    ).toBe(true)
    // Dvorak: the key that types K is where V sits.
    expect(matchCanvasShortcut(press("k", { code: "KeyV" }), "v", mac)).toBe(
      false
    )
  })

  it("takes a symbol typed with Shift, and a digit by its key", () => {
    expect(
      matchCanvasShortcut(press("/", { shiftKey: true }), "slash", mac)
    ).toBe(true)
    expect(
      matchCanvasShortcut(
        press("!", { code: "Digit1", shiftKey: true }),
        "shift+1",
        mac
      )
    ).toBe(true)
  })
})

describe("writing a shortcut", () => {
  it("uses each platform's own names", () => {
    expect(formatCanvasShortcut("mod+shift+g", mac)).toBe("⇧⌘G")
    expect(formatCanvasShortcut("mod+shift+g", windows)).toBe("Ctrl+Shift+G")
    expect(formatCanvasShortcut("alt+up", mac)).toBe("⌥↑")
    expect(getAriaShortcut("mod+shift+g", mac)).toBe("Meta+Shift+G")
    expect(getAriaShortcut("mod+shift+g", windows)).toBe("Control+Shift+G")
  })
})

describe("checkCanvasShortcuts", () => {
  const command = (
    id: string,
    shortcut: string,
    kinds?: string[]
  ): CanvasCommand => ({ id, label: id, shortcut, kinds })

  it("throws when two commands share a key, however it's written", () => {
    expect(() =>
      checkCanvasShortcuts([
        command("one", "mod+shift+k"),
        command("two", "shift+mod+K"),
      ])
    ).toThrow(CanvasShortcutError)
  })

  it("lets a kind have a key of its own", () => {
    expect(() =>
      checkCanvasShortcuts([
        command("open", "enter"),
        command("sibling", "enter", ["topic"]),
        command("row", "enter", ["entity"]),
      ])
    ).not.toThrow()
    expect(() =>
      checkCanvasShortcuts([
        command("sibling", "enter", ["topic"]),
        command("other", "enter", ["topic", "idea"]),
      ])
    ).toThrow('"sibling" and "other" both use the shortcut "enter"')
  })

  it("passes the canvas's own commands", () => {
    expect(() => createCanvas()).not.toThrow()
  })

  it("names the clash when an app's command takes a key", () => {
    expect(() =>
      createCanvas({
        commands: (defaults) => [...defaults, command("mine", "mod+d")],
      })
    ).toThrow('"duplicate" and "mine"')
  })
})

describe("the canvas's own keys", () => {
  // Canvas 1.0's map, key by key: every one still means the same.
  it.each([
    ["Enter", {}, "open"],
    ["c", {}, "connect"],
    ["Backspace", {}, "delete"],
    ["Delete", {}, "delete"],
    ["a", { metaKey: true }, "select-all"],
    ["c", { metaKey: true }, "copy"],
    ["x", { metaKey: true }, "cut"],
    ["v", { metaKey: true }, "paste"],
    ["d", { metaKey: true }, "duplicate"],
    ["z", { metaKey: true }, "undo"],
    ["Z", { metaKey: true, shiftKey: true }, "redo"],
    ["g", { metaKey: true }, "group"],
    ["G", { metaKey: true, shiftKey: true }, "ungroup"],
    ["=", { metaKey: true }, "zoom-in"],
    ["+", { metaKey: true }, "zoom-in"],
    ["-", { metaKey: true }, "zoom-out"],
    ["0", { metaKey: true }, "zoom-reset"],
    ["!", { shiftKey: true, code: "Digit1" }, "fit"],
    ["k", { metaKey: true }, "search"],
    ["/", {}, "search"],
  ])("%s %j is %s", (key, modifiers, id) => {
    expect(getPressed(press(key, modifiers), mac)).toBe(id)
  })

  it("redoes with Ctrl+Y as well", () => {
    expect(getPressed(press("y", { ctrlKey: true }), windows)).toBe("redo")
  })

  it("gives a kind's own command the key while only that kind is selected", () => {
    const options: CanvasControllerOptions = {
      commands: (defaults) => [
        ...defaults,
        { id: "enter-group", label: "", shortcut: "enter", kinds: ["group"] },
      ],
    }
    expect(getPressed(press("Enter"), mac, ["g"], options)).toBe("enter-group")
    expect(getPressed(press("Enter"), mac, ["a"], options)).toBe("open")
    expect(getPressed(press("Enter"), mac, ["a", "g"], options)).toBe("open")
  })
})

describe("getSurfaceCommands", () => {
  const getIds = (
    api: ReturnType<typeof createCanvas>,
    surface: "node-menu" | "pane-menu" | "selection-bar" | "search"
  ) => {
    const context = api.getCommandContext()
    return getSurfaceCommands(context.state.commands, surface, context).map(
      ({ id }) => id
    )
  }

  it("offers only what fits the selection", () => {
    const api = createCanvas()
    api.select({ nodeIds: ["a"] })
    expect(getIds(api, "node-menu")).toContain("group")
    expect(getIds(api, "node-menu")).not.toContain("align")
    expect(getIds(api, "node-menu")).not.toContain("ungroup")
    api.select({ nodeIds: ["a", "b"] })
    expect(getIds(api, "node-menu")).toContain("align")
    expect(getIds(api, "node-menu")).not.toContain("distribute")
    api.select({ nodeIds: ["g"] })
    expect(getIds(api, "node-menu")).toContain("ungroup")
    expect(getIds(api, "node-menu")).toContain("collapse")
  })

  it("offers Tidy up only with something to arrange with", () => {
    expect(getIds(createCanvas(), "pane-menu")).not.toContain("tidy")
    const api = createCanvas({ layout: () => new Map() })
    expect(getIds(api, "pane-menu")).toContain("tidy")
  })

  it("turns off what edits when the canvas can only be viewed", () => {
    const api = createCanvas({ mode: "view" })
    const context = api.getCommandContext()
    const views = getSurfaceCommands(
      context.state.commands,
      "pane-menu",
      context
    )
    expect(views.find(({ id }) => id === "paste")?.canRun).toBe(false)
    expect(views.find(({ id }) => id === "fit")?.canRun).toBe(true)
  })

  it("groups for menus and opens menus out for search", () => {
    const api = createCanvas()
    api.select({ nodeIds: ["a", "b"] })
    const context = api.getCommandContext()
    const views = getSurfaceCommands(
      createDefaultCommands(CANVAS_LABELS),
      "node-menu",
      context
    )
    expect(groupCommands(views).map(({ id }) => id)).toEqual([
      "node",
      "arrange",
      "danger",
    ])
    expect(flattenCommands(views).map(({ id }) => id)).toContain("align-left")
  })
})

describe("the bar over a selection", () => {
  const getBar = (
    api: ReturnType<typeof createCanvas>,
    isNarrow = false
  ): string[][] => {
    const context = api.getCommandContext()
    const views = getSurfaceCommands(
      context.state.commands,
      "selection-bar",
      context
    )
    return getBarSections(views, { isNarrow }).map((section) =>
      section.map(({ id }) => id)
    )
  }

  it("offers one node what one node takes", () => {
    const api = createCanvas()
    api.select({ nodeIds: ["a"] })
    expect(getBar(api)).toEqual([
      ["rename", "connect", "duplicate", "lock-node", "delete"],
    ])
  })

  it("lines the alignments up before the rest for several", () => {
    const api = createCanvas()
    api.select({ nodeIds: ["a", "b"] })
    expect(getBar(api)).toEqual([
      [
        "align-left",
        "align-center",
        "align-right",
        "align-top",
        "align-middle",
        "align-bottom",
      ],
      ["duplicate", "group", "delete"],
    ])
  })

  it("keeps to a few on a narrow canvas, Delete always among them", () => {
    const api = createCanvas()
    api.select({ nodeIds: ["a", "b", "g"] })
    const [bar = []] = getBar(api, true)
    expect(bar).toHaveLength(5)
    expect(bar.at(-1)).toBe("delete")
    expect(bar).toContain("align")
  })

  it("calls it editing the text where the text is the name", () => {
    const api = createCanvas({
      defaultNodes: [
        { id: "n", type: "note", position: { x: 0, y: 0 }, data: {} },
        { id: "a", position: { x: 0, y: 0 }, data: {} },
      ],
    })
    const getLabel = (id: string) => {
      api.select({ nodeIds: [id] })
      const context = api.getCommandContext()
      return getSurfaceCommands(
        context.state.commands,
        "selection-bar",
        context
      ).find((view) => view.id === "rename")?.label
    }
    expect(getLabel("n")).toBe(CANVAS_LABELS.editText)
    expect(getLabel("a")).toBe(CANVAS_LABELS.rename)
  })
})
