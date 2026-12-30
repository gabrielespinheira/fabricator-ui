"use client"

import * as React from "react"

import {
  type IdePlace,
  type IdeTab,
  parseTabId,
  toTabId,
} from "@/registry/bases/__base__/blocks/ide-01/lib/ide-model"
import type { IdeSnapshot } from "@/registry/bases/__base__/blocks/ide-01/lib/ide-project"
import {
  activateTab,
  closeTabs,
  EMPTY_TAB_STRIP_STATE,
  getActiveTab,
  moveTab,
  openTab,
  reopenClosedTab,
  type TabStripState,
  togglePinnedTab,
} from "@/registry/bases/__base__/lib/app-shell-model"

type Groups = {
  /** One strip of tabs, or two side by side. */
  strips: readonly TabStripState[]
  /** The one files open in: the last one someone worked in. */
  focused: number
}

type Target = IdePlace & { tab: string; turn: number }

/** The open files, on one side or both. */
export function useIdeTabs(firstFiles: readonly string[]) {
  const [groups, setGroups] = React.useState<Groups>(() => {
    const tabs = firstFiles.map((path) => toTabId({ path, view: "file" }))
    return {
      strips: [{ ...EMPTY_TAB_STRIP_STATE, tabs, recent: tabs }],
      focused: 0,
    }
  })
  /** Where to go in a file, for its editor to take when it's there. */
  const [target, setTarget] = React.useState<Target | null>(null)

  const changeStrip = (
    index: number,
    change: (strip: TabStripState) => TabStripState
  ) =>
    setGroups((current) => {
      const strips = current.strips.map((strip, at) =>
        at === index ? change(strip) : strip
      )
      // A side nobody has a file in goes away, unless it's the only one.
      const isEmptied = strips.length > 1 && strips[index]?.tabs.length === 0
      return isEmptied
        ? { strips: strips.filter((_, at) => at !== index), focused: 0 }
        : { strips, focused: Math.min(index, strips.length - 1) }
    })

  const show = (
    tab: IdeTab,
    {
      isPreview = false,
      isBeside = false,
      at,
    }: {
      /** Until it's edited or opened again, the next one takes its place. */
      isPreview?: boolean
      /** On the other side, making one when there isn't. */
      isBeside?: boolean
      at?: IdePlace
    } = {}
  ) => {
    const id = toTabId(tab)
    setGroups(({ strips, focused }) => {
      const index = isBeside ? (focused === 0 ? 1 : 0) : focused
      const all =
        index < strips.length ? strips : [...strips, EMPTY_TAB_STRIP_STATE]
      return {
        strips: all.map((strip, position) =>
          position === index
            ? openTab(strip, id, { preview: isPreview })
            : strip
        ),
        focused: index,
      }
    })
    if (at) {
      setTarget((last) => ({ ...at, tab: id, turn: (last?.turn ?? 0) + 1 }))
    }
  }

  /** Changes what every tab shows, and drops those left with nothing. */
  const mapTabs = React.useCallback(
    (change: (tab: IdeTab) => IdeTab | null) =>
      setGroups((current) => {
        const strips = current.strips.map((strip) => {
          const names = new Map(
            strip.tabs.map((id) => {
              const next = change(parseTabId(id))
              return [id, next && toTabId(next)] as const
            })
          )
          if (strip.tabs.every((id) => names.get(id) === id)) return strip
          const rename = (ids: readonly string[]) => [
            ...new Set(ids.flatMap((id) => names.get(id) ?? [])),
          ]
          return {
            ...strip,
            tabs: rename(strip.tabs),
            pinned: rename(strip.pinned),
            recent: rename(strip.recent),
            preview: strip.preview && (names.get(strip.preview) ?? null),
          }
        })
        const left = strips.filter(({ tabs }) => tabs.length > 0)
        return {
          strips: left.length > 0 ? left : strips.slice(0, 1),
          focused: Math.min(current.focused, Math.max(0, left.length - 1)),
        }
      }),
    []
  )

  const strips = groups.strips.map((strip, index) => {
    const activeId = getActiveTab(strip)
    return {
      ...strip,
      activeId,
      active: activeId === null ? null : parseTabId(activeId),
      stripProps: {
        value: activeId,
        onValueChange: (id: string) =>
          changeStrip(index, (current) => activateTab(current, id)),
        onReorder: (id: string, to: number) =>
          changeStrip(index, (current) => moveTab(current, id, to)),
        onPin: (id: string, isPinned: boolean) =>
          changeStrip(index, (current) =>
            current.pinned.includes(id) === isPinned
              ? current
              : togglePinnedTab(current, id)
          ),
        onReopen: () => changeStrip(index, reopenClosedTab),
      },
    }
  })

  return {
    strips,
    focused: groups.focused,
    /** The tab people are working in. */
    active: strips[groups.focused]?.active ?? null,
    target,
    show,
    mapTabs,
    close: (index: number, ids: readonly string[]) =>
      changeStrip(index, (strip) => closeTabs(strip, [...ids])),
    focus: (index: number) =>
      setGroups((current) =>
        current.focused === index ? current : { ...current, focused: index }
      ),
    /** Someone changed the file: its tab is there to stay. */
    keepPreviews: React.useCallback(
      (files: IdeSnapshot["files"]) =>
        setGroups((current) => {
          const isDirty = (id: string) =>
            files.some(
              (file) => file.isDirty && file.path === parseTabId(id).path
            )
          if (
            !current.strips.some(({ preview }) => preview && isDirty(preview))
          )
            return current
          return {
            ...current,
            strips: current.strips.map((strip) =>
              strip.preview && isDirty(strip.preview)
                ? { ...strip, preview: null }
                : strip
            ),
          }
        }),
      []
    ),
  }
}
