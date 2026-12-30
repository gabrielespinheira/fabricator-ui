"use client"

import * as React from "react"

import type { KanbanController } from "@/registry/bases/__base__/hooks/use-kanban"
import {
  getKanbanCardPlace,
  type KanbanCommandDetails,
} from "@/registry/bases/__base__/hooks/use-kanban-commands"

const FOCUS = "[data-kanban-focus]"

const TYPING = "input, textarea, select, [contenteditable=true]"

function getCard(target: HTMLElement) {
  return target.matches(FOCUS)
    ? target.closest<HTMLElement>("[data-kanban-id]")
    : null
}

function focusCard(root: HTMLElement | null, id: string | undefined) {
  const card =
    id === undefined
      ? null
      : root?.querySelector<HTMLElement>(
          `[data-kanban-id="${CSS.escape(id)}"] ${FOCUS}`
        )
  card?.focus()
  return !!card
}

/** The search on the board around an element: its field, or what opens it. */
function getSearch(element: HTMLElement) {
  const search = element
    .closest("[data-slot=kanban]")
    ?.querySelector<HTMLElement>("[data-kanban-search]")
  if (!search) return undefined
  return () => {
    // Where there is no room, the search is a button that opens it.
    if (search instanceof HTMLButtonElement) search.click()
    else search.focus()
  }
}

/** The card beside this one: the next in its column, or the nearest by height across columns. */
function getNeighbour(
  root: HTMLElement,
  card: HTMLElement,
  key: string
): HTMLElement | null {
  const column = card.closest<HTMLElement>("[data-kanban-column]")
  if (!column) return null
  const cards = [...column.querySelectorAll<HTMLElement>("[data-kanban-id]")]
  const place = cards.indexOf(card)
  if (key === "ArrowUp") return cards[place - 1] ?? null
  if (key === "ArrowDown") return cards[place + 1] ?? null
  if (key === "Home") return cards[0] ?? null
  if (key === "End") return cards[cards.length - 1] ?? null
  const lane = column.dataset.kanbanLane
  const columns = [
    ...root.querySelectorAll<HTMLElement>("[data-kanban-column]"),
  ].filter((entry) => entry.dataset.kanbanLane === lane)
  const step = key === "ArrowRight" ? 1 : -1
  const top = card.getBoundingClientRect().top
  for (
    let index = columns.indexOf(column) + step;
    index >= 0 && index < columns.length;
    index += step
  ) {
    const target = columns[index]
    if (!target) break
    let nearest: { card: HTMLElement; distance: number } | null = null
    for (const entry of target.querySelectorAll<HTMLElement>(
      "[data-kanban-id]"
    )) {
      const distance = Math.abs(entry.getBoundingClientRect().top - top)
      if (!nearest || distance < nearest.distance)
        nearest = { card: entry, distance }
    }
    if (nearest) return nearest.card
  }
  return null
}

const ARROWS = [
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "Home",
  "End",
]

/**
 * The board's keyboard. Arrows, Home and End walk between cards; every other
 * key belongs to a command, so an app changes it with `commands`. Nothing here
 * takes a key from something being typed.
 */
function useKanbanKeys<Item>({
  board,
  root,
  getDetails,
}: {
  board: KanbanController<Item>
  root: React.RefObject<HTMLElement | null>
  /** What the parts around the cards know: how one opens, how one is added. */
  getDetails?: (
    details: KanbanCommandDetails<Item>
  ) => KanbanCommandDetails<Item>
}) {
  // A command can take the card that has focus to another column, or off the
  // board, now or once someone has said yes. Focus then goes with it, or to
  // the card beside it, unless a press elsewhere let go of it.
  const kept = React.useRef<{ id: string; nextId?: string } | null>(null)
  React.useLayoutEffect(() => {
    const { current } = kept
    const { activeElement, body } = document
    if (!current || (activeElement && activeElement !== body)) return
    if (!focusCard(root.current, current.id))
      focusCard(root.current, current.nextId)
  })
  React.useEffect(() => {
    const release = () => {
      kept.current = null
    }
    document.addEventListener("pointerdown", release, true)
    return () => document.removeEventListener("pointerdown", release, true)
  }, [])

  function handleKeyDown(event: React.KeyboardEvent<HTMLElement>) {
    // The app's own shortcut already answered.
    if (event.defaultPrevented) return
    const { target, currentTarget } = event
    // A menu or a dialog opened from here bubbles too, and has its own keys.
    if (!(target instanceof HTMLElement) || !currentTarget.contains(target))
      return
    if (target.matches(TYPING)) return
    const card = getCard(target)
    const id = card?.dataset.kanbanId
    kept.current = null
    if (card && ARROWS.includes(event.key)) {
      event.preventDefault()
      if (!event.altKey || !event.shiftKey) {
        getNeighbour(currentTarget, card, event.key)
          ?.querySelector<HTMLElement>(FOCUS)
          ?.focus()
        return
      }
    }
    const item = id === undefined ? undefined : board.byId.get(id)
    const place =
      item === undefined ? undefined : getKanbanCardPlace(board, item)
    const next =
      card &&
      (getNeighbour(currentTarget, card, "ArrowDown") ??
        getNeighbour(currentTarget, card, "ArrowUp"))
    const details: KanbanCommandDetails<Item> = {
      item,
      // Without a card, a key has nothing of the board's to act on.
      ...(item === undefined ? { items: [] } : undefined),
      column: place?.column,
      laneId: place?.laneId,
      focusSearch: getSearch(currentTarget),
      source: "key",
    }
    const ran = board.runShortcut(event, getDetails?.(details) ?? details)
    if (ran === undefined) return
    event.preventDefault()
    // What Escape lets go of here is the selection, not a dialog around it.
    if (ran === "clear-selection") event.stopPropagation()
    if (id !== undefined) kept.current = { id, nextId: next?.dataset.kanbanId }
  }

  return handleKeyDown
}

export { useKanbanKeys }
