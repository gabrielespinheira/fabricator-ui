"use client"

// One menu for a whole region. The region is a plain element until something
// asks for the menu, so a page of cards doesn't pay for menus nobody opens.
import * as React from "react"
import { cn } from "cn"
import { flushSync } from "react-dom"

import {
  FOCUSABLE,
  isElement,
  isMac,
} from "@/registry/bases/__base__/lib/composite-dom"
import { usePopupScope } from "@/registry/bases/__base__/lib/composite-frame"
import {
  getActions,
  type MenuActions,
  MenuItems,
} from "@/registry/bases/__base__/lib/composite-menu"
import type { Point } from "@/registry/bases/__base__/lib/composite-model"
import {
  ContextMenu as ContextRoot,
  ContextMenuCheckboxItem,
  ContextMenuContent,
  ContextMenuGroup,
  ContextMenuItem,
  ContextMenuLabel,
  ContextMenuSeparator,
  ContextMenuShortcut,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
  ContextMenuTrigger,
} from "@/registry/bases/__base__/ui/context-menu"

const parts = {
  Item: ContextMenuItem,
  CheckboxItem: ContextMenuCheckboxItem,
  Separator: ContextMenuSeparator,
  Group: ContextMenuGroup,
  Label: ContextMenuLabel,
  Shortcut: ContextMenuShortcut,
  Sub: ContextMenuSub,
  SubTrigger: ContextMenuSubTrigger,
  SubContent: ContextMenuSubContent,
}

export type ContextMenuProps = {
  children: React.ReactNode
  /** A list, or a function of the target ID for per-item actions. */
  actions: MenuActions
  /** Leaves the region to the browser's own menu, and closes this one. */
  disabled?: boolean
  onOpenChange?: (open: boolean, id: string) => void
}

// The browser's own menu has paste and spelling, which a text field needs more.
const TEXT_FIELDS =
  'input, textarea, select, [contenteditable]:not([contenteditable="false"])'

/** Asks for the menu the way a right click does, so any part can refuse it. */
function askForMenu(target: Element, { x, y }: Point) {
  return !target.dispatchEvent(
    new MouseEvent("contextmenu", {
      bubbles: true,
      cancelable: true,
      button: 2,
      clientX: x,
      clientY: y,
    })
  )
}

/** Opens a menu on the item under a right click, a long press or the menu key. */
export function ContextMenu({
  children,
  actions,
  disabled = false,
  onOpenChange,
}: ContextMenuProps) {
  const scope = usePopupScope()
  const press = useLongPress()
  const opener = React.useRef<HTMLDivElement>(null)
  const [target, setTarget] = React.useState<{
    id: string
    /** Where the focus goes back to. */
    origin: HTMLElement | null
  }>()
  const [isOpen, setOpen] = React.useState(false)
  function change(next: boolean) {
    setOpen(next)
    if (target) onOpenChange?.(next, target.id)
  }
  // Turned off while it is open, or left with nothing to offer.
  const isOver =
    isOpen &&
    (disabled || !target || getActions(actions, target.id).length === 0)
  React.useEffect(() => {
    if (isOver) change(false)
  })

  function show(event: React.MouseEvent<HTMLElement>) {
    const { target: element, currentTarget: region } = event
    // The browser had its own idea of a long press, and was first.
    if (event.nativeEvent.isTrusted) press.onTouchCancel()
    if (
      disabled ||
      event.defaultPrevented ||
      !isElement(element) ||
      // From a popup opened inside, which React still counts as inside.
      !region.contains(element) ||
      element.closest(TEXT_FIELDS)
    )
      return
    const id =
      element.closest<HTMLElement>("[data-composite-id]")?.dataset
        .compositeId ?? ""
    // With nothing to offer here, the browser's menu is more use than none.
    if (getActions(actions, id).length === 0) return
    event.preventDefault()
    event.stopPropagation()
    const origin = element.closest<HTMLElement>(FOCUSABLE)
    flushSync(() => setTarget({ id, origin }))
    if (opener.current)
      askForMenu(opener.current, { x: event.clientX, y: event.clientY })
  }

  return (
    <>
      <div
        data-slot="composite-context-menu"
        className={cn(
          "contents",
          !disabled && "[-webkit-touch-callout:none] pointer-coarse:select-none"
        )}
        {...(!disabled && press)}
        onContextMenu={show}
        onKeyDown={(event) => {
          const { key, target: element } = event
          const isMenuKey =
            key === "ContextMenu" || (key === "F10" && event.shiftKey)
          // Everywhere else the browser turns these keys into the event.
          if (
            !isMenuKey ||
            !isMac() ||
            event.defaultPrevented ||
            event.repeat ||
            !isElement(element)
          )
            return
          const { left, bottom, width } = element.getBoundingClientRect()
          if (askForMenu(element, { x: left + width / 2, y: bottom }))
            event.preventDefault()
        }}
      >
        {children}
      </div>
      {target && (
        <ContextRoot open={isOpen && !isOver} onOpenChange={change}>
          <ContextMenuTrigger ref={opener} hidden />
          <ContextMenuContent
            {...scope}
            className="max-w-(--available-width)"
            finalFocus={() => {
              const { activeElement, body } =
                opener.current?.ownerDocument ?? document
              // An action may have put it somewhere better, such as in a field.
              const isPlaced =
                activeElement !== null &&
                activeElement !== body &&
                !activeElement.closest('[role="menu"]')
              if (isPlaced) return false
              return target.origin?.isConnected ? target.origin : true
            }}
          >
            <MenuItems actions={actions} id={target.id} parts={parts} />
          </ContextMenuContent>
        </ContextRoot>
      )}
    </>
  )
}

const LONG_PRESS = 500
// A finger never rests on one pixel. Past this, it is scrolling or dragging.
const TOLERANCE = 10

// A press belongs to the innermost region.
const claimed = new WeakSet<Event>()

/** iOS has no menu event for a finger that rests, so every browser gets ours. */
function useLongPress() {
  const press = React.useRef<{
    timer: ReturnType<typeof setTimeout>
    origin: Point
    hasOpened: boolean
  }>(undefined)
  const cancel = React.useCallback(() => {
    clearTimeout(press.current?.timer)
    press.current = undefined
  }, [])
  React.useEffect(() => cancel, [cancel])
  return {
    onTouchStart({ nativeEvent, target, touches }: React.TouchEvent) {
      cancel()
      const touch = touches[0]
      if (!touch || touches.length > 1 || claimed.has(nativeEvent)) return
      claimed.add(nativeEvent)
      const origin = { x: touch.clientX, y: touch.clientY }
      const timer = setTimeout(() => {
        if (isElement(target) && target.isConnected)
          current.hasOpened = askForMenu(target, origin)
      }, LONG_PRESS)
      const current = { timer, origin, hasOpened: false }
      press.current = current
    },
    onTouchMove({ touches }: React.TouchEvent) {
      const { origin, hasOpened } = press.current ?? {}
      const touch = touches[0]
      if (!touch || !origin || hasOpened) return
      const { clientX: x, clientY: y } = touch
      if (Math.hypot(x - origin.x, y - origin.y) > TOLERANCE) cancel()
    },
    onTouchEnd(event: React.TouchEvent) {
      // The finger that opened the menu doesn't also press what is under it.
      if (press.current?.hasOpened && event.cancelable) event.preventDefault()
      cancel()
    },
    onTouchCancel: cancel,
  }
}
