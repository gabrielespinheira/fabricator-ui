"use client"

import * as React from "react"

function subscribeNothing() {
  return () => {}
}

/** False during server rendering and hydration, true after. */
export function useHydrated() {
  return React.useSyncExternalStore(
    subscribeNothing,
    () => true,
    () => false
  )
}
