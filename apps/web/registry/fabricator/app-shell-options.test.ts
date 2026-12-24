import { describe, expect, it } from "vitest"

import {
  getHiddenShellOptions,
  getShellOptionSections,
  getShellPlatform,
  getTabChoices,
  isPeekAvailable,
  type ShellOptionSection,
  type ShellOptionValues,
  type ShellProject,
  splitShellOptionGroups,
} from "./app-shell-options"

const OPTIONS: ShellOptionValues = {
  collapse: "icon",
  peek: "none",
  switcher: "menu",
  account: "footer",
  tabs: "none",
  window: "web",
  fullscreen: false,
  glass: true,
}

const web: ShellProject = { hasWeb: true, hasDesktop: false, hasMobile: false }
const desktop: ShellProject = {
  hasWeb: true,
  hasDesktop: true,
  hasMobile: false,
}
const everything: ShellProject = {
  hasWeb: true,
  hasDesktop: true,
  hasMobile: true,
}
const expo: ShellProject = { hasWeb: false, hasDesktop: false, hasMobile: true }

const getKeys = (section: ShellOptionSection | undefined) =>
  section?.groups.flatMap((group) => group.rows.map((row) => row.key))

const getRow = (
  sections: readonly ShellOptionSection[],
  key: keyof ShellOptionValues
) =>
  sections
    .flatMap((section) => section.groups)
    .flatMap((group) => group.rows)
    .find((row) => row.key === key)

const getSection = (
  sections: readonly ShellOptionSection[],
  id: ShellOptionSection["id"]
) => sections.find((section) => section.id === id)

describe("getShellOptionSections", () => {
  it("has a place for every option, once", () => {
    const sections = getShellOptionSections({
      options: OPTIONS,
      project: everything,
    })
    const keys = sections.flatMap(getKeys)
    expect(keys).toHaveLength(new Set(keys).size)
    expect([...keys].sort((a, b) => (a ?? "").localeCompare(b ?? ""))).toEqual(
      Object.keys(OPTIONS).sort((a, b) => a.localeCompare(b))
    )
  })

  it("starts with what applies everywhere, then wide screens", () => {
    const ids = (project: ShellProject) =>
      getShellOptionSections({ options: OPTIONS, project }).map(({ id }) => id)
    expect(ids(desktop)).toEqual(["all", "desktop"])
    expect(ids(everything)).toEqual(["all", "desktop"])
    expect(ids(expo)).toEqual(["all", "desktop"])
  })

  it("asks nothing about phones: the bottom nav is their navigation", () => {
    for (const project of [web, desktop, everything, expo]) {
      const sections = getShellOptionSections({ options: OPTIONS, project })
      expect(getSection(sections, "mobile")).toBeUndefined()
    }
  })

  it("keeps what every screen shows out of the platform sections", () => {
    const sections = getShellOptionSections({
      options: OPTIONS,
      project: everything,
    })
    expect(getKeys(getSection(sections, "all"))).toEqual([
      "switcher",
      "account",
      "tabs",
    ])
    expect(getKeys(getSection(sections, "desktop"))).toEqual([
      "collapse",
      "peek",
      "window",
      "fullscreen",
      "glass",
    ])
  })

  it("names the sections for the apps a project has", () => {
    const titles = (project: ShellProject) =>
      getShellOptionSections({ options: OPTIONS, project }).map(
        ({ title }) => title
      )
    expect(titles(desktop)).toEqual(["All platforms", "Desktop"])
    expect(titles(expo)).toEqual(["All platforms", "Tablets"])

    const describeDesktop = (project: ShellProject) =>
      getSection(
        getShellOptionSections({ options: OPTIONS, project }),
        "desktop"
      )?.description
    expect(describeDesktop(web)).toBe("Wide browser windows.")
    expect(describeDesktop(desktop)).toBe(
      "Wide browser windows and desktop apps."
    )
    expect(describeDesktop(everything)).toBe(
      "Wide browser windows, desktop apps and tablets."
    )
  })

  it("drops what's hidden, and a group or section left empty", () => {
    const sections = getShellOptionSections({
      options: OPTIONS,
      project: desktop,
      hidden: new Set(["window", "fullscreen", "glass"]),
    })
    const titles = (id: ShellOptionSection["id"]) =>
      getSection(sections, id)?.groups.map(({ title }) => title)
    expect(titles("desktop")).toEqual(["Sidebar"])
    expect(
      getShellOptionSections({
        options: OPTIONS,
        project: desktop,
        hidden: new Set(["collapse", "peek", "window", "fullscreen", "glass"]),
      }).map(({ id }) => id)
    ).toEqual(["all"])
  })

  it("gives a switch a label, and a choice its choices", () => {
    const sections = getShellOptionSections({
      options: OPTIONS,
      project: desktop,
    })
    expect(getRow(sections, "glass")).toMatchObject({
      kind: "switch",
      label: "Glass sidebar",
    })
    expect(getRow(sections, "collapse")).toMatchObject({
      kind: "choice",
      label: "Collapse",
      choices: [
        { value: "icon", label: "Icons" },
        { value: "offcanvas", label: "Hide" },
        { value: "none", label: "Never" },
      ],
    })
  })

  it("offers titlebar tabs only with a window", () => {
    const tabs = (project: ShellProject) => {
      const row = getRow(
        getShellOptionSections({ options: OPTIONS, project }),
        "tabs"
      )
      return row?.kind === "choice"
        ? row.choices.map(({ value }) => value)
        : undefined
    }
    expect(tabs(web)).toEqual(["none", "main"])
    expect(tabs(desktop)).toEqual(["none", "main", "titlebar"])
    expect(tabs(expo)).toEqual(["none", "main"])
  })

  it("says what a disabled row is waiting for", () => {
    const off = getShellOptionSections({
      options: { ...OPTIONS, collapse: "icon", window: "web" },
      project: desktop,
    })
    for (const key of ["peek", "fullscreen", "glass"] as const) {
      const row = getRow(off, key)
      expect(row?.isDisabled, key).toBe(true)
      expect(row?.note, key).toMatch(/^Needs /)
    }

    const on = getShellOptionSections({
      options: { ...OPTIONS, collapse: "offcanvas", window: "macos" },
      project: desktop,
    })
    for (const key of ["peek", "fullscreen", "glass"] as const) {
      expect(getRow(on, key)?.isDisabled, key).toBe(false)
      expect(getRow(on, key)?.note, key).toBeUndefined()
    }
  })

  it("leaves window rows on where the real window decides", () => {
    const sections = getShellOptionSections({
      options: { ...OPTIONS, window: "web" },
      project: desktop,
      hidden: new Set(["window", "fullscreen"]),
    })
    expect(getRow(sections, "glass")?.isDisabled).toBe(false)
  })

  it("shows a project's note until a requirement replaces it", () => {
    const notes = { glass: "macOS only.", tabs: "Somewhere." }
    const free = getShellOptionSections({
      options: { ...OPTIONS, window: "macos" },
      project: desktop,
      notes,
    })
    expect(getRow(free, "tabs")?.note).toBe("Somewhere.")
    expect(getRow(free, "glass")?.note).toBe("macOS only.")

    const waiting = getShellOptionSections({
      options: { ...OPTIONS, window: "web" },
      project: desktop,
      notes,
    })
    expect(getRow(waiting, "glass")?.note).toMatch(/^Needs /)
  })
})

describe("a card that previews one platform", () => {
  const sections = (project: ShellProject, platform: "desktop" | "mobile") =>
    getShellOptionSections({ options: OPTIONS, project, platform })
  const titles = (project: ShellProject, platform: "desktop" | "mobile") =>
    sections(project, platform).map(({ title }) => title)
  const keys = (project: ShellProject, platform: "desktop" | "mobile") =>
    sections(project, platform).flatMap(({ groups }) =>
      groups.flatMap(({ rows }) => rows.map(({ key }) => key))
    )

  it("shows a tablet what applies everywhere and its own section", () => {
    expect(titles(expo, "desktop")).toEqual(["All platforms", "Tablets"])
  })

  it("shows a phone only what applies everywhere", () => {
    expect(titles(expo, "mobile")).toEqual(["All platforms"])
  })

  it("shows a desktop app or a wide browser the desktop section", () => {
    expect(titles(everything, "desktop")).toEqual(["All platforms", "Desktop"])
    expect(titles(desktop, "desktop")).toEqual(["All platforms", "Desktop"])
  })

  it("shows a narrow browser window only what applies everywhere", () => {
    expect(titles(everything, "mobile")).toEqual(["All platforms"])
  })

  it("keeps the sidebar's collapse for a tablet", () => {
    expect(keys(expo, "desktop")).toContain("collapse")
    expect(keys(expo, "mobile")).not.toContain("collapse")
  })

  it("keeps every section for a page with no platform of its own", () => {
    expect(
      getShellOptionSections({ options: OPTIONS, project: expo }).map(
        ({ title }) => title
      )
    ).toEqual(["All platforms", "Tablets"])
  })

  it("reads the platform from the window's size class", () => {
    expect(getShellPlatform({ isPhone: true })).toBe("mobile")
    expect(getShellPlatform({ isPhone: false })).toBe("desktop")
  })
})

describe("splitShellOptionGroups", () => {
  const group = (title: string, rowCount: number) => ({
    title,
    rows: Array.from({ length: rowCount }, () => ({
      kind: "switch" as const,
      key: "glass" as const,
      label: title,
      note: undefined,
      isDisabled: false,
    })),
  })
  const titles = (groups: readonly { title: string }[]) =>
    groups.map(({ title }) => title)

  it("balances the columns by rows, keeping the order", () => {
    const [left, right] = splitShellOptionGroups([
      group("Sidebar", 3),
      group("Main", 2),
      group("Window", 1),
    ])
    expect(titles(left)).toEqual(["Sidebar"])
    expect(titles(right)).toEqual(["Main", "Window"])
  })

  it("leans left on a tie", () => {
    const [left, right] = splitShellOptionGroups([
      group("Sidebar", 3),
      group("Main", 2),
      group("Window", 3),
    ])
    expect(titles(left)).toEqual(["Sidebar", "Main"])
    expect(titles(right)).toEqual(["Window"])
  })

  it("keeps a lone group on the left", () => {
    const [left, right] = splitShellOptionGroups([group("Only", 2)])
    expect(titles(left)).toEqual(["Only"])
    expect(right).toEqual([])
  })
})

describe("what a project's shell offers", () => {
  it("never offers what only the preview uses", () => {
    for (const project of [web, desktop, everything, expo]) {
      const hidden = getHiddenShellOptions(project)
      expect(hidden.has("window")).toBe(true)
      expect(hidden.has("fullscreen")).toBe(true)
    }
  })

  it("offers glass only with a desktop app", () => {
    expect(getHiddenShellOptions(web).has("glass")).toBe(true)
    expect(getHiddenShellOptions(expo).has("glass")).toBe(true)
    expect(getHiddenShellOptions(desktop).has("glass")).toBe(false)
  })

  it("offers peek where there's a pointer", () => {
    expect(getHiddenShellOptions(web).has("peek")).toBe(false)
    expect(getHiddenShellOptions(everything).has("peek")).toBe(false)
    expect(getHiddenShellOptions(expo).has("peek")).toBe(true)
  })

  it("keeps the tab choices the project can honour", () => {
    const values = (project: ShellProject) =>
      getTabChoices(project).map(({ value }) => value)
    expect(values(web)).toEqual(["none", "main"])
    expect(values(desktop)).toEqual(["none", "main", "titlebar"])
  })

  it("offers peek only for an off-canvas sidebar", () => {
    expect(isPeekAvailable({ collapse: "offcanvas" })).toBe(true)
    expect(isPeekAvailable({ collapse: "icon" })).toBe(false)
  })
})
