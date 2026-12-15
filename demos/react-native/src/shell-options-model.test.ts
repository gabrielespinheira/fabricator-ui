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
  it("opens the sidebar as a drawer, as on the web", () => {
    expect(defaults.mobileSidebar).toBe("drawer")
  })

  it("counts what differs from the defaults", () => {
    expect(countChangedOptions(defaults, defaults)).toBe(0)
    expect(
      countChangedOptions(
        { ...defaults, tabs: "none", customize: true },
        defaults
      )
    ).toBe(2)
  })

  it("starts from the desktop example's shell, with a tab bar", () => {
    expect(getDefaultShellOptions()).toEqual({
      ...DEFAULT_EXPLORER_OPTIONS,
      bottomNav: true,
    })
  })

  it("lays out what a React Native project can honour, phones first", () => {
    const sections = getShellOptionSections({
      options: defaults,
      project: NATIVE_PROJECT,
      hidden: NATIVE_HIDDEN_OPTIONS,
    })
    expect(sections.map(({ title }) => title)).toEqual([
      "All platforms",
      "Phones",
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

  it("offers header actions on a phone, where the primary action joins the bar", () => {
    expect(getNativeHiddenOptions({ isPhone: true }).has("actions")).toBe(false)
  })
})
