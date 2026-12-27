import { describe, expect, it } from "vitest"

import { DEFAULT_PLAYGROUND_OPTIONS } from "@/app/(view)/app-shell/_lib/options"

import {
  createShellOptionsMessage,
  getLookPreviewQuery,
  getPreviewLayout,
  getShellPreviewQuery,
  isShellPreviewReady,
  loadShellPreviewOptions as loadWithRuntime,
  readShellOptionsMessage,
  SHELL_PREVIEW_READY,
} from "./shell-preview"

/** The options alone; the runtime has its own test. */
function loadShellPreviewOptions(query: string) {
  const {
    desktop: _desktop,
    panelOpen: _panelOpen,
    panel: _panel,
    status: _status,
    saas: _saas,
    appShell: _appShell,
    ...options
  } = loadWithRuntime(query)
  return options
}

describe("the preview's address", () => {
  it("carries the desktop runtime", () => {
    const query = getShellPreviewQuery(DEFAULT_PLAYGROUND_OPTIONS, "tauri")
    expect(query).toBe("?desktop=tauri")
    expect(loadWithRuntime(query).desktop).toBe("tauri")
  })

  it("says when the panel starts open, closed unless asked", () => {
    const query = getShellPreviewQuery(DEFAULT_PLAYGROUND_OPTIONS, null, true)
    expect(query).toBe("?panelOpen=true")
    expect(loadWithRuntime(query).panelOpen).toBe(true)
    expect(loadWithRuntime("").panelOpen).toBe(false)
  })

  it("shows the SaaS block in the Look step, with or without its shell", () => {
    expect(
      loadWithRuntime(getLookPreviewQuery(DEFAULT_PLAYGROUND_OPTIONS, true))
    ).toMatchObject({ saas: true, appShell: true })
    expect(
      loadWithRuntime(getLookPreviewQuery(DEFAULT_PLAYGROUND_OPTIONS, false))
    ).toMatchObject({ saas: true, appShell: false })
    expect(loadWithRuntime("").saas).toBe(false)
  })

  it("shows the shell a link carries options for, unless it's off", () => {
    const options = { ...DEFAULT_PLAYGROUND_OPTIONS, tabs: "main" as const }
    expect(getLookPreviewQuery(options, true)).toBe("?tabs=main")
    expect(loadWithRuntime(getLookPreviewQuery(options, false))).toMatchObject({
      saas: true,
      appShell: false,
    })
  })

  it("is empty for the default options", () => {
    expect(getShellPreviewQuery(DEFAULT_PLAYGROUND_OPTIONS)).toBe("")
  })

  it("holds only what differs", () => {
    expect(
      getShellPreviewQuery({
        ...DEFAULT_PLAYGROUND_OPTIONS,
        collapse: "icon",
      })
    ).toBe("?collapse=icon")
  })

  it("carries the parts a preview shows around the shell", () => {
    const query = getShellPreviewQuery(
      DEFAULT_PLAYGROUND_OPTIONS,
      null,
      false,
      {
        panel: true,
        status: false,
      }
    )
    expect(query).toBe("?panel=true")
    expect(loadWithRuntime(query)).toMatchObject({ panel: true, status: false })
    expect(loadWithRuntime("")).toMatchObject({ panel: false, status: false })
  })

  it("reads back what it writes", () => {
    const options = {
      ...DEFAULT_PLAYGROUND_OPTIONS,
      collapse: "offcanvas" as const,
      tabs: "titlebar" as const,
    }
    expect(loadShellPreviewOptions(getShellPreviewQuery(options))).toEqual(
      options
    )
  })

  it("keeps the default for a value it doesn't know", () => {
    expect(loadShellPreviewOptions("?collapse=square")).toEqual(
      DEFAULT_PLAYGROUND_OPTIONS
    )
  })
})

describe("the messages between the page and the preview", () => {
  it("carries the options as a query", () => {
    expect(
      readShellOptionsMessage(createShellOptionsMessage("?tabs=main"))
    ).toBe("?tabs=main")
  })

  it("carries the default options as an empty query", () => {
    expect(readShellOptionsMessage(createShellOptionsMessage(""))).toBe("")
  })

  it("ignores anything else that reaches the window", () => {
    expect(readShellOptionsMessage(null)).toBeNull()
    expect(readShellOptionsMessage("?tabs=main")).toBeNull()
    expect(readShellOptionsMessage({ type: "other", query: "" })).toBeNull()
    expect(readShellOptionsMessage(SHELL_PREVIEW_READY)).toBeNull()
  })

  it("recognises the preview saying it is ready", () => {
    expect(isShellPreviewReady(SHELL_PREVIEW_READY)).toBe(true)
    expect(isShellPreviewReady(createShellOptionsMessage(""))).toBe(false)
    expect(isShellPreviewReady(undefined)).toBe(false)
  })
})

describe("getPreviewLayout", () => {
  const stage = { width: 825, height: 625 }

  it("draws a browser at a desktop's width, scaled to fill the stage", () => {
    const { frame, scale } = getPreviewLayout("browser", stage)
    expect(frame.width).toBe(1280)
    expect(frame.width * scale).toBeCloseTo(stage.width)
    expect(frame.height * scale).toBeCloseTo(stage.height)
  })

  it("fills a wide stage with a browser at full size", () => {
    const wide = { width: 1500, height: 900 }
    expect(getPreviewLayout("browser", wide)).toEqual({ frame: wide, scale: 1 })
  })

  it("keeps a phone-wide stage's own width, so a browser shows the phone layout", () => {
    const narrow = { width: 390, height: 700 }
    expect(getPreviewLayout("browser", narrow)).toEqual({
      frame: narrow,
      scale: 1,
    })
  })

  it("draws a window at a desktop's width, scaled to the stage", () => {
    const { frame, scale } = getPreviewLayout("macos", stage)
    expect(frame.width).toBe(1100)
    expect(frame.width * scale).toBeCloseTo(801)
    expect(frame.height * scale).toBeCloseTo(601)
    expect(getPreviewLayout("windows", stage)).toEqual({ frame, scale })
  })

  it("never scales a window past its real size", () => {
    expect(getPreviewLayout("macos", { width: 1500, height: 900 })).toEqual({
      frame: { width: 1476, height: 876 },
      scale: 1,
    })
  })

  it("keeps a phone's real size and fits it in the stage", () => {
    const phone = getPreviewLayout("phone", stage)
    expect(phone.frame).toEqual({ width: 410, height: 864 })
    expect(phone.frame.height * phone.scale).toBeCloseTo(stage.height)
  })

  it("never enlarges a phone", () => {
    expect(getPreviewLayout("phone", { width: 2000, height: 1400 }).scale).toBe(
      1
    )
  })

  it("stays at full size until the stage is measured", () => {
    expect(getPreviewLayout("phone", { width: 0, height: 0 }).scale).toBe(1)
    expect(getPreviewLayout("macos", { width: 0, height: 0 }).scale).toBe(1)
  })
})
