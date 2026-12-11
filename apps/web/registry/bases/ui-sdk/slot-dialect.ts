// UI SDK's part names and state attributes in compiled source (contract 1).
//
// A UI SDK part keeps its own `data-slot` and state attributes, so the
// selectors that the style map, shared components and hooks write for Base
// UI's parts are renamed when a file compiles for UI SDK. Only selectors
// change: a `data-slot` a component sets on its own element keeps its name.
// The names were read from UI SDK's rendered parts (beta.24).

import type { CssObject } from "@/registry/fabricator/css-object"

/** Base UI part slots that UI SDK draws under another name. */
const SLOT_NAMES: Record<string, string> = {
  "context-menu-content": "menu-content",
  "context-menu-sub-content": "menu-content",
  "dropdown-menu-content": "menu-content",
  "dropdown-menu-sub-content": "menu-content",
  "multi-select-chip-remove": "combobox-chip-remove",
  "multi-select-icon": "combobox-trigger",
  "multi-select-item": "combobox-item",
  "number-field-group": "number-input-group",
  "radio-group-indicator": "radio-indicator",
  "radio-group-item": "radio",
  "slider-range": "slider-indicator",
  "tabs-content": "tabs-panel",
  "tabs-trigger": "tabs-tab",
  "toggle-group-item": "toggle",
}

// `[data-slot=x]`, `[data-slot="x"]`, `[data-slot='x']` and Tailwind's
// `data-[slot=x]`, ending at the closing quote or bracket.
const SLOT_SELECTOR = /(\[data-slot=["']?|data-\[slot=)([a-z0-9-]+)(?=["'\]])/g

// Base UI's open trigger (`data-popup-open`) and open panel's trigger
// (`data-panel-open`) are `data-open` on UI SDK.
const OPEN_ATTRIBUTE = /data-(?:popup|panel)-open(?![\w-])/g

// Base UI marks the selected tab `data-active`; UI SDK `data-selected`, bare.
// The variant becomes `data-[selected]:`, because shadcn/tailwind.css makes
// `data-selected:` match React Aria's `data-selected="true"`.
const ACTIVE_TAB_VARIANT = /data-active(?=:)/g
const ACTIVE_TAB_ATTRIBUTE = /data-active(?![\w-])/g
const TABS_FILES = new Set(["ui/tabs.tsx"])

// UI SDK opens a popup where it's written, so a wrapper's child selectors
// would reach one open inside it: a Button Group's corner radii, or
// `relative` on focus, which pulls a popover out of the top layer's fixed
// position. Child and sibling rules skip popups: the `*:` variant, `[&>*]`,
// and a bare `[data-slot]` after `>` or `~`.
const NOT_POPUP = ":not(:where([popover],dialog))"
const CHILD_VARIANT = /(?<=^|[\s"'`:])\*:/g
const CHILD_ANY = /&>\*(?=[\]:])/g
const BARE_SLOT_CHILD = /([>~])\[data-slot\](?![=\w-])/g

/** `source`, compiled at `filePath`, with UI SDK's slots and attributes. */
function rewriteForUiSdk(source: string, filePath: string): string {
  const renamed = source
    .replace(
      SLOT_SELECTOR,
      (_match, prefix: string, slot: string) =>
        `${prefix}${SLOT_NAMES[slot] ?? slot}`
    )
    .replace(OPEN_ATTRIBUTE, "data-open")
    .replace(CHILD_VARIANT, "*:not-[:where([popover],dialog)]:")
    .replace(CHILD_ANY, `&>*${NOT_POPUP}`)
    .replace(BARE_SLOT_CHILD, `$1[data-slot]${NOT_POPUP}`)
  return TABS_FILES.has(filePath)
    ? renamed
        .replace(ACTIVE_TAB_VARIANT, "data-[selected]")
        .replace(ACTIVE_TAB_ATTRIBUTE, "data-selected")
    : renamed
}

/** An item's `css`, with UI SDK's slots and attributes in its selectors. */
function rewriteCssForUiSdk(css: CssObject): CssObject {
  return Object.fromEntries(
    Object.entries(css).map(([key, value]) => [
      rewriteForUiSdk(key, ""),
      typeof value === "string" ? value : rewriteCssForUiSdk(value),
    ])
  )
}

/**
 * `css` with every selector that names a renamed slot also matching UI SDK's
 * part, for the website, which renders both bases on one page.
 */
function withUiSdkSelectors(css: CssObject): CssObject {
  return Object.fromEntries(
    Object.entries(css).map(([key, value]) => {
      if (typeof value === "string") return [key, value]
      const renamed = rewriteForUiSdk(key, "")
      const selector =
        key.startsWith("@") || renamed === key ? key : `${key}, ${renamed}`
      return [selector, withUiSdkSelectors(value)]
    })
  )
}

export { rewriteCssForUiSdk, rewriteForUiSdk, SLOT_NAMES, withUiSdkSelectors }
