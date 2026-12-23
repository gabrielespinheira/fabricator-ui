import { readFileSync } from "node:fs"
import path from "node:path"
import { describe, expect, it } from "vitest"

const GUARD = 'data-slot="app-shell-panel-trigger-guard"'

const styleMap = readFileSync(
  path.join(__dirname, "../../styles/fabricator/app-shell.css"),
  "utf8"
)

describe.each(["base"])("the inset frame in a %s window", (base) => {
  it("places the drag region before the shell controls", () => {
    const source = readFileSync(
      path.join(__dirname, "../shared/ui/app-shell.tsx"),
      "utf8"
    )
    const body = source.slice(
      source.indexOf("<SidebarProvider"),
      source.indexOf("</SidebarProvider>")
    )
    expect(body).toMatch(/<AppShellFrameDragRegion \/>[\s\S]*\{children\}/)
  })
})

// A real press in a window goes through the native hit test, which a browser
// test never reaches: Electron applies app-region rects in document order, later
// ones winning, and a press inside a drag rect moves the window and never reaches
// the page. The pinned toggle lives in the main column, ahead of the panel's
// header, so the panel has to give the toggle's spot back after that header.
describe.each(["base"])("the pinned panel toggle in a %s window", (base) => {
  const source = readFileSync(
    path.join(__dirname, "../shared/ui/app-shell.tsx"),
    "utf8"
  )
  const panel = source.slice(
    source.indexOf("function AppShellPanel("),
    source.indexOf("function AppShellPanelResizeHandle(")
  )
  // The docked branch: sheets and drawers come first and have no pinned toggle.
  const dockedContent = panel.lastIndexOf("{content}")
  const inner = panel.indexOf('data-slot="app-shell-panel-inner"')

  it("has a guard after the docked panel's content", () => {
    expect(inner).toBeGreaterThan(-1)
    expect(inner).toBeLessThan(dockedContent)
    expect(panel.indexOf(GUARD)).toBeGreaterThan(dockedContent)
  })

  it("keeps the guard on the panel itself, which doesn't slide", () => {
    const closesInner = panel.indexOf("</div>", dockedContent)
    expect(panel.indexOf(GUARD)).toBeGreaterThan(closesInner)
  })
})

// Dialogs, menus and toasts are portalled outside the shell and float over its
// drag regions, which would swallow presses on them in a window.
describe("what floats over the shell", () => {
  // The shell marks the body and the body's child that holds it. `&` as well
  // as that child: the shell can itself be a child of the body, and the whole
  // shell would match and the window couldn't be dragged at all.
  const outside =
    ":is(body[data-app-shell-window]>:not(&,[data-app-shell-root]),body[data-app-shell-window]>:not(&,[data-app-shell-root])_*)"
  const shell = styleMap.slice(styleMap.indexOf(".cn-app-shell {"))
  const rule = shell.slice(0, shell.indexOf("}"))

  it("stays out of the drag regions", () => {
    expect(rule).toContain(`[${outside}]:[-webkit-app-region:no-drag]`)
    expect(rule).toContain(`[${outside}]:[app-region:no-drag]`)
  })

  // `:has()` on the shell in a rule that ends below it restyles every element
  // of the page on every insert, in every app, window or not.
  it("asks the shell's attributes, never :has()", () => {
    expect(rule).not.toContain(":has(")
  })

  it("is marked by the Base UI shell", () => {
    const source = readFileSync(
      path.join(__dirname, "../shared/ui/app-shell.tsx"),
      "utf8"
    )
    for (const attribute of [
      "data-app-shell-window",
      "data-app-shell-root",
      "data-sidebar-expanded",
      "data-panel-right-open",
      "data-panel-trigger-pinned",
    ])
      expect(source).toContain(attribute)
  })
})

describe("the guard's rule", () => {
  const rule = styleMap.slice(
    styleMap.indexOf(".cn-app-shell-panel-trigger-guard"),
    styleMap.indexOf(".cn-app-shell-panel-trigger {")
  )

  it("takes the spot out of the drag regions", () => {
    expect(rule).toContain("[-webkit-app-region:no-drag]")
    expect(rule).toContain("[app-region:no-drag]")
  })

  it("only shows beside a pinned toggle", () => {
    expect(rule).toContain("in-data-pinned-toggle:block")
  })
})

describe("the pinned Details toggle", () => {
  it("keeps the toggle visible across the main card edge in WebKit", () => {
    const rule = styleMap.slice(
      styleMap.indexOf(".cn-app-shell-main {"),
      styleMap.indexOf(".cn-app-shell-header {")
    )
    const pinned = "data-pinned-toggle"
    expect(rule).toContain(`${pinned}:overflow-visible`)
    expect(rule).not.toContain(`${pinned}:overflow-y-clip`)
  })
})

// One descendant `:has()` on an element that holds the whole page restyles
// hundreds of elements at every insert. A direct child's is free.
describe("the shell's own rules", () => {
  it("never ask about a descendant with :has()", () => {
    const pageLevel = styleMap
      .split("\n}")
      .filter((rule) => /\.cn-app-shell(?:-body|-main|-content)? \{/.test(rule))
    expect(pageLevel.length).toBeGreaterThan(2)
    for (const rule of pageLevel) {
      const classes = rule.slice(rule.indexOf("@apply"))
      expect(classes.match(/(?:^|[\s:])has-(?!\[>)[^\s:]*/g) ?? []).toEqual([])
      expect(classes).not.toMatch(/\/(?:app-shell|sidebar-wrapper):has/)
    }
    expect(styleMap).not.toMatch(
      /group-has-(?!\[>)[^ ]*\/(?:app-shell|sidebar-wrapper):/
    )
    expect(styleMap).not.toContain(":root:has(")
    // Without an element, the body answers too, where every popup lands.
    expect(styleMap).not.toContain("in-[:has(")
  })
})
