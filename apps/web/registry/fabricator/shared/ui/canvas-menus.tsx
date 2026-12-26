"use client"

// The menu a right click, a long press or the menu key opens, drawn from the
// Canvas's commands: one added or removed there is added or removed here.
import * as React from "react"

import { formatCanvasShortcut } from "@/registry/bases/__base__/lib/canvas-command-model"
import {
  type CanvasApi,
  type CanvasMenuTarget,
} from "@/registry/bases/__base__/lib/canvas-controller"
import { getTargetMenu } from "@/registry/bases/__base__/lib/canvas-picker-model"
import { useCanvasContext } from "@/registry/bases/__base__/ui/canvas-context"
import { getCanvasIcon } from "@/registry/bases/__base__/ui/canvas-icons"
import { useCanvasPopups } from "@/registry/bases/__base__/ui/canvas-popup-triggers"

const subscribeToNothing = () => () => {}

function isAppleDevice() {
  return /Mac|iPhone|iPad|iPod/.test(navigator.platform || navigator.userAgent)
}

/**
 * The keyboard in front of someone: whether it's Apple's, and how it writes a
 * shortcut. A server can't know, so its page says ⌘ until the browser does.
 */
function useCanvasKeys() {
  const isMac = React.useSyncExternalStore(
    subscribeToNothing,
    isAppleDevice,
    () => true
  )
  return React.useMemo(
    () => ({
      isMac,
      format: (shortcut: string) => formatCanvasShortcut(shortcut, { isMac }),
    }),
    [isMac]
  )
}

/**
 * Gives focus back to what had it, or to the canvas, when nothing took it
 * from a control that has gone: a field, a picker or the app may have.
 */
function returnFocus(api: CanvasApi, to?: Element | null) {
  requestAnimationFrame(() => {
    const active = document.activeElement
    const isLost =
      !active ||
      active === document.body ||
      active.closest("[role=menu]") !== null
    if (!isLost) return
    if (to instanceof HTMLElement && to !== document.body && to.isConnected)
      to.focus({ preventScroll: true })
    else api.focus()
  })
}

function CanvasMenuAt({
  target,
  open,
}: {
  target: CanvasMenuTarget
  open: boolean
}) {
  const { api, store } = useCanvasContext("CanvasMenu")
  const { format } = useCanvasKeys()
  const popups = useCanvasPopups()
  // As they were when it opened: a menu that changes under the pointer, or
  // while it closes, gets the wrong thing pressed.
  const [{ label, groups, opener }] = React.useState(() => ({
    ...getTargetMenu(store.get(), target, { getIcon: getCanvasIcon, format }),
    opener: document.activeElement,
  }))

  if (!popups || groups.length === 0) return null
  return (
    <popups.ControlMenu
      label={label}
      groups={groups}
      point={target.point}
      open={open}
      onOpenChange={(next) => {
        if (next) return
        api.closeOverlay()
        returnFocus(api, opener)
      }}
    />
  )
}

/** The menu of whatever was right clicked, pressed for long or focused. */
function CanvasMenu() {
  const { overlay } = useCanvasContext("CanvasMenu")
  const target = overlay?.kind === "menu" ? overlay.target : null
  // The last one stays while it closes, and each one is a menu of its own.
  const [last, setLast] = React.useState({ target, count: 0 })
  if (target && target !== last.target)
    setLast({ target, count: last.count + 1 })
  if (!last.target) return null
  return (
    <CanvasMenuAt
      key={last.count}
      target={last.target}
      open={target !== null}
    />
  )
}

export { CanvasMenu, returnFocus, useCanvasKeys }
