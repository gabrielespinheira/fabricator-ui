import { describe, expect, it } from "vitest"

import { parseAppShellParams } from "../../../apps/web/app/(view)/app-shell/_lib/app-shell-source"
import { DEFAULT_EXPLORER_OPTIONS } from "../../../apps/web/app/(view)/desktop/_lib/explorer-options"
import { getShellOptionSections } from "../../../apps/web/registry/fabricator/app-shell-options"
import {
  buildInstallCommand,
  countChangedOptions,
  getDefaultShellOptions,
  getNativeHiddenOptions,
  NATIVE_HIDDEN_OPTIONS,
  NATIVE_PROJECT,
  type ShellOptions,
} from "./shell-options-model"

const defaults = getDefaultShellOptions()

function parseCommand(options: ShellOptions) {
  const url = buildInstallCommand(options).match(/"(.+)"/)?.[1]
  if (!url) throw new Error("The command has no URL")
  return new URL(url).searchParams
}

describe("the React Native App Shell card", () => {
  it("counts what differs from the defaults", () => {
    expect(countChangedOptions(defaults, defaults)).toBe(0)
    expect(
      countChangedOptions(
        { ...defaults, tabs: "none", switcher: "command" },
        defaults
      )
    ).toBe(2)
  })

  it("starts from the desktop example's shell", () => {
    expect(getDefaultShellOptions()).toEqual(DEFAULT_EXPLORER_OPTIONS)
  })

  it("installs what the card shows, read back by the endpoint", () => {
    const options: ShellOptions = { ...defaults, collapse: "icon" }
    const params = parseCommand(options)
    expect(params.get("platform")).toBe("native")
    expect(parseAppShellParams(params)).toMatchObject({
      collapse: "icon",
      switcher: defaults.switcher,
      account: defaults.account,
      tabs: defaults.tabs,
    })
  })

  it("lays out what a React Native project can honour, with no phone section", () => {
    const sections = getShellOptionSections({
      options: defaults,
      project: NATIVE_PROJECT,
      hidden: NATIVE_HIDDEN_OPTIONS,
    })
    // Phones always get the bottom bar, and the toggle reveals the sidebar.
    expect(sections.map(({ title }) => title)).toEqual([
      "All platforms",
      "Tablets",
    ])
    const keys = sections.flatMap(({ groups }) =>
      groups.flatMap(({ rows }) => rows.map(({ key }) => key))
    )
    for (const missing of ["peek", "window", "fullscreen", "glass"] as const) {
      expect(keys).not.toContain(missing)
    }
  })

  it("offers a tablet everything it can draw", () => {
    expect(getNativeHiddenOptions({ isPhone: false })).toEqual(
      NATIVE_HIDDEN_OPTIONS
    )
  })
})
