"use client"

// The buttons that open something over the canvas. They're plain buttons until
// the popups have loaded, which starts with the first of them on the page: the
// graph doesn't wait for menus nobody opened, and a diagram in a page, which
// has no buttons, never asks for them.
import * as React from "react"

import { Button } from "@/registry/bases/__base__/ui/button"
import { CANVAS_ICONS } from "@/registry/bases/__base__/ui/canvas-icons"
import { type CanvasToolGroupProps } from "@/registry/bases/__base__/ui/canvas-popups"
import { type ControlMenuProps } from "@/registry/bases/__base__/ui/property-controls"

const importPopups = () => import("@/registry/bases/__base__/ui/canvas-popups")

type CanvasPopups = Awaited<ReturnType<typeof importPopups>>

let popups: CanvasPopups | null = null
let loading: Promise<CanvasPopups> | null = null
const listeners = new Set<() => void>()

/**
 * Hands the popups to the buttons, which are drawn again with them. That takes
 * focus from one that has it, so it waits for someone in a toolbar to leave,
 * unless they pressed a button that needs one.
 */
function deliver(loaded: CanvasPopups, isAsked: boolean) {
  const bar = document.activeElement?.closest("[role=toolbar]")
  if (bar && !isAsked) {
    const wait = () => requestAnimationFrame(() => deliver(loaded, false))
    bar.addEventListener("focusout", wait, { once: true })
    return
  }
  if (popups) return
  popups = loaded
  for (const listener of listeners) listener()
}

/** Loads the popups; `isAsked` when someone is waiting for one. */
function loadCanvasPopups(isAsked = false) {
  loading ??= importPopups()
  loading.then(
    (loaded) => deliver(loaded, isAsked),
    // Offline: the buttons still work, and the next one to need them retries.
    () => {
      loading = null
    }
  )
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** The popups once they're here, asking for them the first time. */
function useCanvasPopups() {
  React.useEffect(() => loadCanvasPopups(), [])
  return React.useSyncExternalStore(
    subscribe,
    () => popups,
    () => null
  )
}

/** A button with its name, and its key, on hover and focus. */
function CanvasTooltip({
  label,
  children,
}: {
  label: string
  children: React.ReactElement
}) {
  const loaded = useCanvasPopups()
  if (!loaded) return children
  return <loaded.ControlTooltip label={label}>{children}</loaded.ControlTooltip>
}

/** Opens as soon as it can, for a press before the popups were here. */
function useOpening() {
  const [isOpen, setOpen] = React.useState(false)
  const ask = () => {
    setOpen(true)
    loadCanvasPopups(true)
  }
  return { isOpen, setOpen, ask }
}

/** A button that opens a menu. */
function CanvasMenuButton(
  props: Omit<ControlMenuProps, "open" | "onOpenChange" | "point">
) {
  const { isOpen, setOpen, ask } = useOpening()
  const loaded = useCanvasPopups()
  if (loaded)
    return (
      <loaded.ControlMenu {...props} open={isOpen} onOpenChange={setOpen} />
    )
  const {
    label,
    children,
    render,
    variant = "ghost",
    size = "icon-xs",
    className,
  } = props
  return React.cloneElement(
    render ?? (
      <Button
        aria-label={label}
        variant={variant}
        size={size}
        className={className}
      />
    ),
    { "aria-haspopup": "menu", onClick: ask } as React.ComponentProps<"button">,
    children
  )
}

/** The button of a tool's group, which holds the rest of it. */
function CanvasToolGroupButton(props: CanvasToolGroupProps) {
  const { isOpen, setOpen, ask } = useOpening()
  const loaded = useCanvasPopups()
  if (loaded)
    return (
      <loaded.CanvasToolGroup
        {...props}
        isOpen={isOpen}
        onOpenChange={setOpen}
      />
    )
  return React.cloneElement(
    props.render,
    {
      "aria-haspopup": "dialog",
      onClick: ask,
    } as React.ComponentProps<"button">,
    CANVAS_ICONS.menu
  )
}

export {
  CanvasMenuButton,
  CanvasToolGroupButton,
  CanvasTooltip,
  loadCanvasPopups,
  useCanvasPopups,
}
