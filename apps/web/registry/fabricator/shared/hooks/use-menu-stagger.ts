"use client"

// Menu stagger for any menu popup, on every base. The motion-stagger utility
// can only count a row among its siblings, so each group of a menu would
// start its own sequence. When the popup mounts, this writes each row's place
// in the whole menu (--motion-stagger-index) and the row count
// (--motion-stagger-count), once, before the first frame: no layout is read.
// Rows are menu items, options, group labels, submenu triggers and anything
// marked data-menu-row; a rule comes in with the row after it, and a row
// inside another row (a theme row's radio buttons) comes in with it
// (menu-stagger-model). A submenu is its own popup, so its rows start their
// own sequence.
import * as React from "react"

import {
  getStaggerOrder,
  type StaggerKind,
} from "@/registry/bases/__base__/lib/menu-stagger-model"

const MENU_ROWS = [
  '[role="menuitem"]',
  '[role="menuitemcheckbox"]',
  '[role="menuitemradio"]',
  '[role="option"]',
  '[data-slot="dropdown-menu-label"]',
  '[data-slot="context-menu-label"]',
  '[data-slot="menubar-label"]',
  '[data-slot="select-label"]',
  "[data-menu-row]",
].join(", ")

// Base UI's Select draws its rule as presentation, so it goes by its slot.
const MENU_RULES = '[role="separator"], [data-slot="select-separator"]'

function writeStaggerOrder(popup: HTMLElement) {
  const elements = [
    ...popup.querySelectorAll<HTMLElement>(`${MENU_ROWS}, ${MENU_RULES}`),
  ]
  const kinds = elements.map<StaggerKind>((element) => {
    if (element.matches(MENU_RULES)) return "rule"
    const outer = element.parentElement?.closest(MENU_ROWS)
    return outer && popup.contains(outer) ? "inner" : "row"
  })
  const { indices, count } = getStaggerOrder(kinds)
  popup.style.setProperty("--motion-stagger-count", String(count))
  elements.forEach((element, index) => {
    element.style.setProperty("--motion-stagger-index", String(indices[index]))
  })
}

/** A ref for a menu popup that orders its rows' stagger as it mounts. */
export function useMenuStagger<T extends HTMLElement>() {
  return React.useCallback((popup: T | null) => {
    if (popup) writeStaggerOrder(popup)
  }, [])
}
