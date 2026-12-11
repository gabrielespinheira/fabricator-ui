import { type Registry } from "shadcn/schema"

import { FABRICATOR_EXCLUDED_ITEMS } from "@/registry/fabricator/registry"

import { ui as baseUi } from "../../base/ui/_registry"
import { UI_SDK_DEPENDENCIES } from "../ui-sdk-version"

// Base UI-only items a UI SDK component swaps for its own: the Combobox's
// list window is Base UI's virtualized mode.
const UI_SDK_REPLACEMENTS: Record<string, string> = {
  "combobox-window": "combobox-dialect",
}

// UI SDK components that take Base UI's popup props through the dialect.
const POPUP_DIALECT_ITEMS = new Set([
  "alert-dialog",
  "combobox",
  "context-menu",
  "dialog",
  "dropdown-menu",
  "popover",
  "sheet",
])

// The same components as Base UI under the same names (contract 1). Items the
// library leaves out have no UI SDK source.
export const ui: Registry["items"] = baseUi
  .filter((item) => !(item.name in FABRICATOR_EXCLUDED_ITEMS))
  .map((item) => {
    const registryDependencies = (item.registryDependencies ?? []).map(
      (name) => UI_SDK_REPLACEMENTS[name] ?? name
    )
    if (POPUP_DIALECT_ITEMS.has(item.name)) {
      registryDependencies.push("popup-dialect")
    }
    return {
      ...item,
      registryDependencies,
      dependencies: item.dependencies?.flatMap((dependency) =>
        dependency === "@base-ui/react" ? UI_SDK_DEPENDENCIES : [dependency]
      ),
    }
  })
