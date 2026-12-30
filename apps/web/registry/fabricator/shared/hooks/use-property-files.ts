"use client"

// Files an app keeps under a reference of its own: an id in its storage, with
// a link that runs out. The app says how to reach one, now or in a moment, and
// is asked once more when a picture or a player can't load what it said.
import * as React from "react"

import { type PropertyFile } from "@/registry/bases/__base__/lib/property-model"

type PropertyFileSource = Partial<
  Pick<PropertyFile, "url" | "thumbnail" | "name" | "type" | "size">
>

/** How to reach a file; nothing when there is no way. */
type GetFileSource = (
  file: PropertyFile
) =>
  | PropertyFileSource
  | null
  | undefined
  | Promise<PropertyFileSource | null | undefined>

type Entry = { source: PropertyFileSource | null; hasRetried: boolean }

type FileSources = {
  read: (file: PropertyFile) => PropertyFileSource | null
  /** Asks again, the first time only. Whether it did. */
  retry: (file: PropertyFile) => boolean
  subscribe: (listener: () => void) => () => void
}

function createFileSources(getSource: { current: GetFileSource }): FileSources {
  const entries = new Map<string, Entry>()
  const listeners = new Set<() => void>()
  function ask(file: PropertyFile, key: string, hasRetried: boolean) {
    const answer = getSource.current(file)
    if (!(answer instanceof Promise)) {
      entries.set(key, { source: answer ?? null, hasRetried })
      return
    }
    // The last link stays while a new one is on its way.
    entries.set(key, { source: entries.get(key)?.source ?? null, hasRetried })
    const settle = (source: PropertyFileSource | null | undefined) => {
      entries.set(key, { source: source ?? null, hasRetried })
      for (const listener of listeners) listener()
    }
    answer.then(settle, () => settle(null))
  }
  return {
    read(file) {
      const key = file.reference
      if (!key) return null
      if (!entries.has(key)) ask(file, key, false)
      return entries.get(key)?.source ?? null
    },
    retry(file) {
      const key = file.reference
      if (!key || entries.get(key)?.hasRetried) return false
      ask(file, key, true)
      for (const listener of listeners) listener()
      return true
    },
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
  }
}

const FileSourcesContext = React.createContext<FileSources | null>(null)

/** Says how to reach the files below it that have a `reference`. */
function PropertyFilesProvider({
  getFileSource,
  children,
}: {
  getFileSource: GetFileSource
  children?: React.ReactNode
}) {
  const latest = React.useRef(getFileSource)
  React.useLayoutEffect(() => {
    latest.current = getFileSource
  })
  const [sources] = React.useState(() => createFileSources(latest))
  return React.createElement(
    FileSourcesContext.Provider,
    { value: sources },
    children
  )
}

const neverChanges = () => () => {}

/** A file as it can be reached now, and what to do when that didn't load. */
function usePropertyFile(file: PropertyFile): {
  file: PropertyFile
  /** Asks for a new link once; `false` when there is none to ask for. */
  retry: () => boolean
} {
  const sources = React.use(FileSourcesContext)
  const source = React.useSyncExternalStore(
    sources?.subscribe ?? neverChanges,
    () => sources?.read(file) ?? null,
    () => sources?.read(file) ?? null
  )
  return {
    file: source ? { ...file, ...source } : file,
    retry: () => sources?.retry(file) ?? false,
  }
}

export {
  PropertyFilesProvider,
  usePropertyFile,
  type GetFileSource,
  type PropertyFileSource,
}
