"use client"

// A Group's selection as its items read it. The value lives in a store, so
// choosing an item renders that item and the one it replaces, not the Group.
import * as React from "react"

import {
  createTrackedStore,
  type TrackedStore,
  useTrackedSelector,
} from "@/registry/bases/__base__/lib/tracked-store"

export type SelectionState = {
  selected: ReadonlySet<string>
  /** The item Tab stops at, once the group knows its items. */
  stop?: string
}

export type SelectionValue = {
  store: TrackedStore<SelectionState>
  select: (id: string) => void
  /** Adds an enabled item to arrow-key navigation until the returned function runs. */
  register: (node: HTMLElement, id: string) => () => void
  /** Moves focus for an arrow, Home or End key. */
  navigate: (event: React.KeyboardEvent<HTMLElement>) => void
  /** One tab stop for the whole group, at the last focused item. */
  roving: boolean
  focus: (id: string) => void
  /** Set when the items are tabs. */
  tabs?: {
    tabId: (id: string) => string
    panelId: (id: string) => string
    /** The fill that slides to the selected tab, inside its tab list. */
    Track: React.ComponentType
  }
}

export const Selection = React.createContext<SelectionValue | null>(null)

// What an item reads outside a group.
const none = createTrackedStore<SelectionState>({ selected: new Set() })

/** Whether the group has the item selected; renders again when that changes. */
export function useSelected(
  group: SelectionValue | null,
  id: string | undefined
) {
  return useTrackedSelector(
    group?.store ?? none,
    ({ selected }) => id !== undefined && selected.has(id)
  )
}

/** Whether Tab stops at the item; renders again when that changes. */
export function useTabStop(group: SelectionValue | null, id: string) {
  return useTrackedSelector(group?.store ?? none, ({ selected, stop }) =>
    // Until the group settles, as in server HTML, that is what it selects.
    stop === undefined ? selected.has(id) : stop === id
  )
}
