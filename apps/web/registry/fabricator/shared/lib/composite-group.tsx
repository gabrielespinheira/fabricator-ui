"use client"

import * as React from "react"
import { cn } from "cn"

import { warnOnce } from "@/registry/bases/__base__/lib/composite-context"
import {
  isBefore,
  isRtl,
  isVisible,
} from "@/registry/bases/__base__/lib/composite-dom"
import {
  controlRadius,
  useShape,
} from "@/registry/bases/__base__/lib/composite-frame"
import {
  changeSelection,
  getRovingIndex,
  getTabIndex,
  type SelectionLimits,
} from "@/registry/bases/__base__/lib/composite-model"
import {
  Selection,
  type SelectionState,
  type SelectionValue,
} from "@/registry/bases/__base__/lib/composite-selection"
import {
  FluidHoverSelection,
  useFluidHover,
} from "@/registry/bases/__base__/lib/fluid-hover"
import { createTrackedStore } from "@/registry/bases/__base__/lib/tracked-store"

type OneChoice<Id extends string> = {
  /** The itemId that is on. Null for none. */
  value?: Id | null
  defaultValue?: string | null
}

type Roving = {
  /** Arrow keys move between items with one tab stop. On by default. */
  roving?: boolean
}

// The type of `value` is the handler's too, so that it can be the setter of a
// state that holds "list" or "board".
type Choices<Id extends string, CanBeEmpty extends boolean> =
  | (OneChoice<Id> &
      Roving & {
        selection: "single"
        /** Pressing the choice again clears it, which reports null. */
        allowEmpty?: CanBeEmpty
        onValueChange?: (id: true extends CanBeEmpty ? Id | null : Id) => void
      })
  | (Roving & {
      selection: "multiple"
      value?: readonly Id[]
      defaultValue?: readonly string[]
      onValueChange?: (ids: Id[]) => void
      /** The fewest and the most that can be on. */
      min?: number
      max?: number
    })
  | (OneChoice<Id> & {
      selection: "tabs"
      onValueChange?: (id: Id) => void
      /** Automatic selects a tab as soon as it receives focus. */
      activation?: "manual" | "automatic"
    })
  | {
      selection?: undefined
      value?: undefined
      defaultValue?: undefined
      onValueChange?: undefined
    }

export type GroupProps<
  Id extends string = string,
  CanBeEmpty extends boolean = boolean,
> = Choices<Id, CanBeEmpty> & { children: React.ReactNode }

/** The same for every selection. */
type SelectionOptions = SelectionLimits & {
  selection?: "single" | "multiple" | "tabs"
  value?: string | readonly string[] | null
  onValueChange?: (ids: string[]) => void
  activation?: "manual" | "automatic"
  roving?: boolean
}

const TAB = '[role="tab"]'
const TAB_LIST = '[role="tablist"]'

/**
 * Shares one selection between the Buttons and Surfaces inside it that have an
 * itemId. It renders no element, so the layout and its role stay yours.
 */
export function Group<
  Id extends string = string,
  CanBeEmpty extends boolean = false,
>(props: GroupProps<Id, CanBeEmpty>) {
  const {
    children,
    defaultValue,
    roving = true,
    onValueChange,
    ...options
  } = props as Omit<SelectionOptions, "onValueChange"> & {
    children: React.ReactNode
    defaultValue?: SelectionOptions["value"]
    onValueChange?(value: string | string[] | null): void
  }
  const { selection, value } = options
  const prefix = React.useId()
  const [group] = React.useState(() =>
    createSelection(
      toSelected(value === undefined ? defaultValue : value, selection)
    )
  )
  React.useLayoutEffect(() =>
    group.update({
      ...options,
      roving,
      onValueChange: (ids) =>
        onValueChange?.(selection === "multiple" ? ids : (ids[0] ?? null)),
    })
  )
  React.useEffect(() => watchTabKey(group.showTabStop), [group])
  React.useEffect(() => {
    if (selection === "tabs")
      warnOnce(
        "group-tablist",
        'Group selection="tabs" needs one Surface role="tablist" around its Buttons.',
        group.isMissingTabList
      )
  }, [group, selection])
  const context = React.useMemo<SelectionValue | null>(
    () =>
      selection
        ? {
            ...group,
            roving: roving && selection !== "tabs",
            tabs:
              selection === "tabs"
                ? {
                    tabId: (id) => prefix + "-tab-" + encodeURIComponent(id),
                    panelId: (id) =>
                      prefix + "-panel-" + encodeURIComponent(id),
                    Track: TabIndicator,
                  }
                : undefined,
          }
        : null,
    [group, selection, roving, prefix]
  )
  return <Selection.Provider value={context}>{children}</Selection.Provider>
}

function toSelected(
  value: SelectionOptions["value"],
  selection: SelectionOptions["selection"]
): ReadonlySet<string> {
  const ids = typeof value === "string" ? [value] : (value ?? [])
  return new Set(selection === "multiple" ? ids : ids.slice(0, 1))
}

function isSameSelection(a: ReadonlySet<string>, b: ReadonlySet<string>) {
  return a.size === b.size && [...a].every((id) => b.has(id))
}

type Items = Iterable<readonly [HTMLElement, string]>
function getFirstId(items: Items) {
  let first: readonly [HTMLElement, string] | undefined
  for (const item of items)
    if (!first || isBefore(item[0], first[0])) first = item
  return first?.[1]
}

/** A Group's selection and focus, outside React: made once, told of each render. */
function createSelection(initial: ReadonlySet<string>) {
  const store = createTrackedStore<SelectionState>({ selected: initial })
  // Its enabled Buttons, in the order they arrived.
  const items = new Map<HTMLElement, string>()
  let options: SelectionOptions = {}
  let isSettled = false
  let isQueued = false
  let asked: string | undefined

  // Items come and go one by one, often without the Group rendering. It
  // settles once they all have, before the page paints.
  function change() {
    isSettled = false
    if (isQueued) return
    isQueued = true
    queueMicrotask(() => {
      isQueued = false
      settle()
    })
  }

  function settle() {
    if (isSettled || !options.selection || items.size === 0) return
    isSettled = true
    const { selected, stop } = store.get()
    const ids = new Set(items.values())
    if (options.selection !== "tabs") {
      if (!options.roving || (stop !== undefined && ids.has(stop))) return
      const chosen = [...items].filter(([, id]) => selected.has(id))
      store.set({
        selected,
        stop: getFirstId(chosen.length > 0 ? chosen : items),
      })
      return
    }
    const [current] = selected
    if (current !== undefined && ids.has(current)) {
      asked = undefined
      return
    }
    // The selected tab can disappear or become disabled. Uncontrolled tabs
    // repair themselves; controlled tabs are asked once per missing ID.
    const first = getFirstId(items)
    if (first === undefined) return
    if (options.value === undefined)
      return store.set({ selected: new Set([first]) })
    store.set({ selected, stop: first })
    if (current === asked) return
    asked = current
    options.onValueChange?.([first])
  }

  function select(id: string) {
    const { selection, value, onValueChange } = options
    if (!selection) return
    const { selected, stop } = store.get()
    const next = changeSelection(
      [...selected],
      id,
      selection === "multiple" ? "multiple" : "single",
      options
    )
    if (isSameSelection(selected, new Set(next))) return
    if (value === undefined)
      store.set({
        selected: new Set(next),
        // Tab stops at the selected tab, wherever the arrow keys went.
        stop: selection === "tabs" ? undefined : stop,
      })
    onValueChange?.(next)
  }

  return {
    store,
    select,
    update(next: SelectionOptions) {
      if (next.selection !== options.selection) isSettled = false
      options = next
      const { selected, stop } = store.get()
      // Without a value of the app's, a selection of one keeps the first.
      const value = next.value === undefined ? [...selected] : next.value
      const wanted = toSelected(value, next.selection)
      if (!isSameSelection(wanted, selected)) {
        isSettled = false
        store.set({
          selected: wanted,
          stop: next.selection === "tabs" ? undefined : stop,
        })
      }
      settle()
    },
    register(node: HTMLElement, id: string) {
      items.set(node, id)
      change()
      return () => {
        items.delete(node)
        change()
      }
    },
    focus(id: string) {
      const { selected, stop } = store.get()
      if (options.roving && options.selection !== "tabs" && stop !== id)
        store.set({ selected, stop: id })
    },
    navigate(event: React.KeyboardEvent<HTMLElement>) {
      const { key, currentTarget: current } = event
      const isTabs = options.selection === "tabs"
      if (
        !(key.startsWith("Arrow") || key === "Home" || key === "End") ||
        event.defaultPrevented ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        !(isTabs || options.roving)
      )
        return
      const list = isTabs ? current.closest(TAB_LIST) : null
      if (isTabs && !list) return
      const nodes = [...items.keys()]
        .filter(
          (node) =>
            (!list || node.closest(TAB_LIST) === list) && isVisible(node)
        )
        .sort((a, b) => (isBefore(a, b) ? -1 : 1))
      const index = nodes.indexOf(current)
      if (index < 0) return
      const next = list
        ? getTabIndex(
            key,
            index,
            nodes.length,
            list.getAttribute("aria-orientation") === "vertical",
            isRtl(list)
          )
        : getRovingIndex(key, index, nodes.length, isRtl(current))
      const target = next === undefined ? undefined : nodes[next]
      if (!target) return
      event.preventDefault()
      target.focus()
      const id = items.get(target)
      if (list && options.activation === "automatic" && id !== undefined)
        select(id)
    },
    /** Moves the tab stop off an item that CSS hides, or Tab would skip the group. */
    showTabStop() {
      const { selected, stop } = store.get()
      if (
        !options.selection ||
        (options.selection !== "tabs" && !options.roving)
      )
        return
      for (const [node, id] of items)
        if (
          (stop === undefined ? selected.has(id) : stop === id) &&
          isVisible(node)
        )
          return
      const first = getFirstId([...items].filter(([node]) => isVisible(node)))
      if (first !== undefined) store.set({ selected, stop: first })
    },
    isMissingTabList() {
      return ![...items.keys()].some((node) => node.closest(TAB_LIST))
    },
  }
}

// Focus moves after this event, so the page's groups can still answer it.
const checks = new Set<() => void>()
function onKeyDown(event: KeyboardEvent) {
  if (event.key === "Tab") for (const check of checks) check()
}
function watchTabKey(check: () => void) {
  if (checks.size === 0) document.addEventListener("keydown", onKeyDown, true)
  checks.add(check)
  return () => {
    checks.delete(check)
    if (checks.size === 0)
      document.removeEventListener("keydown", onKeyDown, true)
  }
}

// The fill behind the selected tab. It attaches to the list it is drawn in
// and follows the tabs there, so nothing renders as it moves.
function TabIndicator() {
  const shape = useShape()
  const { attach, selection } = useFluidHover({
    items: TAB,
    selected: TAB + '[aria-selected="true"]',
    axis: "auto",
  })
  const attachList = React.useCallback(
    (node: HTMLSpanElement | null) => {
      if (!node) return
      attach(node.parentElement)
      return () => attach(null)
    },
    [attach]
  )
  return (
    <FluidHoverSelection
      ref={attachList}
      data-slot="composite-tab-indicator"
      selection={selection}
      className={cn(
        "cn-tabs-selection",
        shape === "pill" ? "rounded-full" : controlRadius
      )}
    />
  )
}
