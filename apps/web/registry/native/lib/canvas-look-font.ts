import * as React from "react"

import { type CanvasLook } from "@/registry/fabricator/shared/lib/canvas-look"

// The font a canvas's look writes in. A kit loads it, which takes a moment:
// until then words draw in the app's own, and a family React Native doesn't
// have yet would do so for good.

const families = new Map<string, string>()
const listeners = new Set<() => void>()

/** Says a look's font has loaded, under this family. */
function setLookFont(name: string, family: string) {
  if (families.get(name) === family) return
  families.set(name, family)
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** The family people's words on the canvas are drawn in, once it's there. */
function useLookFont(look: CanvasLook | undefined) {
  return React.useSyncExternalStore(subscribe, () =>
    look ? families.get(look.name) : undefined
  )
}

export { setLookFont, useLookFont }
