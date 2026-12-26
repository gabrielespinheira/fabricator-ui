// The menu a long press opens on the native Canvas, drawn from its commands:
// one added or removed there is added or removed here. A phone has no room
// beside the finger, so it's a sheet, as every menu here is.
import * as React from "react"

import { type CanvasMenuTarget } from "@/registry/fabricator/shared/lib/canvas-controller"
import { getTargetMenu } from "@/registry/fabricator/shared/lib/canvas-picker-model"
import { ControlSheet } from "@/registry/native/lib/control-sheet"
import { useCanvasContext } from "@/registry/native/ui/canvas-context"
import { getCanvasIcon } from "@/registry/native/ui/canvas-icons"

function CanvasMenuAt({
  target,
  open,
}: {
  target: CanvasMenuTarget
  open: boolean
}) {
  const { api, store } = useCanvasContext("CanvasMenu")
  // As they were when it opened: a menu that changes while it closes gets the
  // wrong thing pressed.
  const [{ label, groups }] = React.useState(() =>
    getTargetMenu(store.get(), target, { getIcon: getCanvasIcon })
  )
  const isEmpty = groups.length === 0
  React.useEffect(() => {
    if (open && isEmpty) api.closeOverlay()
  }, [api, isEmpty, open])
  return (
    <ControlSheet
      label={label}
      groups={groups}
      open={open && !isEmpty}
      onOpenChange={(next) => {
        const { overlay } = store.get()
        // A row such as Connect to… has already opened the next thing.
        if (!next && overlay?.kind === "menu" && overlay.target === target)
          api.closeOverlay()
      }}
    />
  )
}

/** The menu of whatever was pressed for long. */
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

export { CanvasMenu }
