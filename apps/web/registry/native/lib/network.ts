// Whether the app should spare the connection, for the whole app. React
// Native doesn't say how a connection is metered, so the app does, through
// FabricatorRoot's `network`. The website's network policy, for React Native.

import * as React from "react"

export type NetworkMode = "auto" | "full" | "lite"

export type NetworkPolicy = {
  /** Fetch only what someone asks for: no preload, no autoplay. */
  lite: boolean
}

const FULL: NetworkPolicy = { lite: false }
const LITE: NetworkPolicy = { lite: true }

let network = FULL
const listeners = new Set<() => void>()

/** The app's network policy now. */
export function getNetwork() {
  return network
}

/** `auto` is `full` until React Native can tell a metered connection. */
export function setNetworkMode(mode: NetworkMode) {
  const next = mode === "lite" ? LITE : FULL
  if (next === network) return
  network = next
  for (const listener of [...listeners]) listener()
}

export function subscribeToNetwork(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** The app's network policy; renders again when it changes. */
export function useNetwork() {
  return React.useSyncExternalStore(subscribeToNetwork, getNetwork, getNetwork)
}
