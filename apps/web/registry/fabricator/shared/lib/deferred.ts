"use client"

// Code a screen doesn't need in order to be drawn: what a popup holds, the
// library behind a drag, a glow around a live microphone. It loads when the
// page is idle, or at once when someone asks for it, so a page shows sooner
// and nothing waits by the time it's pressed.
import * as React from "react"

import { getNetwork } from "@/registry/bases/__base__/lib/network"

/** Code that loads later. Make one per file, outside components. */
export type Deferred<T> = {
  /** The code, or null until it's here. */
  get: () => T | null
  /** Starts the download, unless it's here or under way. */
  load: () => void
  /** Starts it for someone waiting, and keeps trying until they stop. */
  want: () => () => void
  subscribe: (listener: () => void) => () => void
}

/** How long after a failed download someone waiting for it tries again. */
const RETRY_MS = 2000

/** `defer(() => import("…"))`: a file that loads later. */
export function defer<T>(importFile: () => Promise<T>): Deferred<T> {
  let file: T | null = null
  let loading: Promise<void> | null = null
  let waiting = 0
  const listeners = new Set<() => void>()
  const load = () => {
    loading ??= importFile().then(
      (loaded) => {
        file = loaded
        for (const listener of listeners) listener()
      },
      // Offline, as a rule. Without anyone waiting, the next ask tries again.
      () => {
        loading = null
        if (waiting > 0) setTimeout(() => waiting > 0 && load(), RETRY_MS)
      }
    )
  }
  return {
    get: () => file,
    load,
    want: () => {
      waiting += 1
      load()
      return () => {
        waiting -= 1
      }
    },
    subscribe: (listener) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
  }
}

const getNothing = () => null

/** A file once it's here, which `isWanted` asks for at once. Null until then. */
export function useDeferred<T>(file: Deferred<T>, isWanted = false): T | null {
  React.useEffect(() => (isWanted ? file.want() : undefined), [file, isWanted])
  return React.useSyncExternalStore(file.subscribe, file.get, getNothing)
}

/** Loads a file when the page is idle, unless the connection is to be spared. */
export function usePreload(file: Deferred<unknown>, isOn = true) {
  React.useEffect(() => {
    if (!isOn || file.get() || getNetwork().lite) return
    return onIdle(file.load)
  }, [file, isOn])
}

/** Runs once the page has nothing to do, within a second. Returns a way out. */
export function onIdle(run: () => void) {
  // Safari has no idle callback.
  if (typeof requestIdleCallback !== "function") {
    const timer = setTimeout(run, 200)
    return () => clearTimeout(timer)
  }
  const request = requestIdleCallback(run, { timeout: 1000 })
  return () => cancelIdleCallback(request)
}
