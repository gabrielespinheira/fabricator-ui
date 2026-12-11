import { describe, expect, it } from "vitest"

import {
  rewriteCssForUiSdk,
  rewriteForUiSdk,
  withUiSdkSelectors,
} from "./slot-dialect"

describe("rewriteForUiSdk", () => {
  it("renames slot selectors to the parts UI SDK draws", () => {
    expect(
      rewriteForUiSdk(
        'in-data-[slot=dropdown-menu-content]:h-8 [&_[data-slot="radio-group-item"]]:size-4',
        "ui/item.tsx"
      )
    ).toBe('in-data-[slot=menu-content]:h-8 [&_[data-slot="radio"]]:size-4')
    expect(
      rewriteForUiSdk(
        "querySelector('[data-slot=slider-range]')",
        "lib/use-picker.ts"
      )
    ).toBe("querySelector('[data-slot=slider-indicator]')")
  })

  it("leaves slots that only start with a renamed name", () => {
    expect(
      rewriteForUiSdk("data-[slot=tabs-trigger-label]:px-2", "ui/tabs.tsx")
    ).toBe("data-[slot=tabs-trigger-label]:px-2")
  })

  it("leaves data-slot values a component sets on its own elements", () => {
    expect(
      rewriteForUiSdk('data-slot="multi-select-item-indicator"', "ui/x.tsx")
    ).toBe('data-slot="multi-select-item-indicator"')
    expect(rewriteForUiSdk('data-slot="tabs-trigger"', "ui/x.tsx")).toBe(
      'data-slot="tabs-trigger"'
    )
  })

  it("names an open popup's trigger and panel as UI SDK does", () => {
    expect(
      rewriteForUiSdk(
        'data-popup-open:bg-hover data-panel-open:rotate-180 "data-popup-open"',
        "ui/user-menu.tsx"
      )
    ).toBe('data-open:bg-hover data-open:rotate-180 "data-open"')
  })

  // shadcn/tailwind.css makes `data-selected:` match React Aria's
  // data-selected="true"; UI SDK sets the attribute bare.
  it("reads a selected tab from a bare data-selected in Tabs only", () => {
    expect(
      rewriteForUiSdk(
        "data-active:bg-surface-4 group-data-[variant=default]/tabs-list:data-active:text-fg [&[data-active]]:z-1",
        "ui/tabs.tsx"
      )
    ).toBe(
      "data-[selected]:bg-surface-4 group-data-[variant=default]/tabs-list:data-[selected]:text-fg [&[data-selected]]:z-1"
    )
    expect(rewriteForUiSdk("data-active:bg-hover", "ui/sidebar.tsx")).toBe(
      "data-active:bg-hover"
    )
  })

  // UI SDK opens a popup where it's written, so a wrapper's child rules
  // would reach it (a Button Group's corner radii, `relative` on focus).
  it("keeps a wrapper's child selectors off popups open inside it", () => {
    expect(
      rewriteForUiSdk(
        "*:focus-visible:relative md:*:data-slot:rounded-r-none **:x [&>*]:y",
        "ui/button-group.tsx"
      )
    ).toBe(
      "*:not-[:where([popover],dialog)]:focus-visible:relative md:*:not-[:where([popover],dialog)]:data-slot:rounded-r-none **:x [&>*:not(:where([popover],dialog))]:y"
    )
    expect(
      rewriteForUiSdk(
        "[&>[data-slot]~[data-slot]]:border-l-0 [&>[data-slot]:not(:has(~[data-slot]))]:rounded-r-2 [&>[data-slot=input]]:z-1",
        "ui/button-group.tsx"
      )
    ).toBe(
      "[&>[data-slot]:not(:where([popover],dialog))~[data-slot]:not(:where([popover],dialog))]:border-l-0 [&>[data-slot]:not(:where([popover],dialog)):not(:has(~[data-slot]:not(:where([popover],dialog))))]:rounded-r-2 [&>[data-slot=input]]:z-1"
    )
  })
})

describe("rewriteCssForUiSdk", () => {
  it("renames slots in an item's selectors, nested ones too", () => {
    expect(
      rewriteCssForUiSdk({
        "@layer base": {
          "[data-slot=tabs-trigger]:is([data-active], [data-selected])": {
            color: "var(--foreground)",
            "&[data-slot=slider-range]": { opacity: "1" },
          },
        },
      })
    ).toEqual({
      "@layer base": {
        "[data-slot=tabs-tab]:is([data-active], [data-selected])": {
          color: "var(--foreground)",
          "&[data-slot=slider-indicator]": { opacity: "1" },
        },
      },
    })
  })
})

describe("withUiSdkSelectors", () => {
  it("matches both bases' parts where a selector names a renamed slot", () => {
    expect(
      withUiSdkSelectors({
        "@layer base": {
          "[data-slot=button], [data-slot=tabs-trigger]": { color: "red" },
          "[data-slot=switch]": { color: "blue" },
        },
      })
    ).toEqual({
      "@layer base": {
        "[data-slot=button], [data-slot=tabs-trigger], [data-slot=button], [data-slot=tabs-tab]":
          { color: "red" },
        "[data-slot=switch]": { color: "blue" },
      },
    })
  })
})
