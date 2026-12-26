"use client"

// A value many components read, where each cares about a few of its fields.
//
// A context hands every reader the whole value and renders them all when any
// field changes: a width that changes on each pixel of a resize renders the
// parts that only asked whether the window is a phone. Here a reader renders
// again only when a field it has read changes. The value keeps its shape, so
// a hook that returned a context value can return this one instead.

import * as React from "react"

type TrackedStore<T> = {
  get: () => T
  /** Replaces the value and tells the readers. */
  set: (next: T) => void
  subscribe: (listener: () => void) => () => void
}

/** What reading takes, so a store can keep `set` to itself. */
type ReadableStore<T> = Pick<TrackedStore<T>, "get" | "subscribe">

function createTrackedStore<T>(initial: T): TrackedStore<T> {
  let value = initial
  const listeners = new Set<() => void>()
  return {
    get: () => value,
    set: (next) => {
      if (Object.is(value, next)) return
      value = next
      for (const listener of listeners) listener()
    },
    subscribe: (listener) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
  }
}

/** Whether a field in `keys` differs between two values, by identity. */
function hasChangedKeys<T extends object>(
  previous: T,
  next: T,
  keys: ReadonlySet<keyof T>
) {
  for (const key of keys) {
    if (!Object.is(previous[key], next[key])) return true
  }
  return false
}

function isFieldOf<T extends object>(
  value: T,
  key: string | symbol
): key is Extract<keyof T, string> {
  return typeof key === "string" && key in value
}

/**
 * The store's value as an object whose fields report being read. A field is
 * read from the store when asked for, so one read later, in a handler, is the
 * value as it is then.
 */
function trackReads<T extends object>(
  store: ReadableStore<T>,
  onRead: (key: Extract<keyof T, string>) => void
): T {
  return new Proxy(store.get(), {
    get: (target, key, receiver) => {
      const value = store.get()
      if (!isFieldOf(value, key)) return Reflect.get(target, key, receiver)
      onRead(key)
      return value[key]
    },
  })
}

const subscribeToNothing = () => () => {}

/**
 * The store's value. The component renders again when a field it has read
 * changes, and gets a new object then, as it would from a context. Without a
 * store (a part used outside its provider) it returns null.
 */
function useTracked<T extends object>(store: ReadableStore<T>): T
function useTracked<T extends object>(store: ReadableStore<T> | null): T | null
function useTracked<T extends object>(store: ReadableStore<T> | null) {
  const [read] = React.useState(() => new Set<keyof T>())
  const seen = React.useRef<T | null>(null)
  const subscribe = React.useMemo(
    () => (store ? store.subscribe : subscribeToNothing),
    [store]
  )
  // The snapshot keeps its identity until a field that was read changes,
  // which is what lets a change to the others pass without a render.
  const getSnapshot = React.useCallback(() => {
    if (!store) return null
    const next = store.get()
    const previous = seen.current
    if (previous && !hasChangedKeys(previous, next, read)) return previous
    seen.current = next
    return next
  }, [store, read])
  const snapshot = React.useSyncExternalStore(
    subscribe,
    getSnapshot,
    getSnapshot
  )
  return React.useMemo(
    () =>
      store && snapshot ? trackReads(store, (key) => read.add(key)) : null,
    [store, snapshot, read]
  )
}

/**
 * One value worked out from the store. The component renders again when the
 * result changes, however often the fields behind it do: a panel that asks
 * whether it still fits reads the width on every pixel and renders when the
 * answer flips. The result is compared by identity, so return a primitive.
 */
function useTrackedSelector<T, S>(
  store: ReadableStore<T>,
  select: (value: T) => S
) {
  const getSnapshot = () => select(store.get())
  return React.useSyncExternalStore(store.subscribe, getSnapshot, getSnapshot)
}

export {
  createTrackedStore,
  hasChangedKeys,
  trackReads,
  useTracked,
  useTrackedSelector,
  type ReadableStore,
  type TrackedStore,
}
