"use client"

import * as React from "react"

import {
  deleteSketch,
  listSketches,
  loadSketch,
  saveSketch,
} from "@/registry/bases/__base__/blocks/sketch-01/lib/sketch-api"
import { FIRST_ID } from "@/registry/bases/__base__/blocks/sketch-01/lib/sketch-data"
import {
  getNewName,
  type Sketch,
  type SketchSummary,
} from "@/registry/bases/__base__/blocks/sketch-01/lib/sketch-model"

type Drawing = Pick<Sketch, "nodes" | "edges">

/** How long after the last stroke a sketch is saved. */
const SAVE_AFTER = 800

/**
 * The person's sketches, the one that's open, and saving it as it changes.
 * `onSaveError` says when that didn't work; the drawing stays as it is, and
 * the next change tries again.
 */
export function useSketches({ onSaveError }: { onSaveError: () => void }) {
  const [sketches, setSketches] = React.useState<readonly SketchSummary[]>([])
  const [openId, setOpenId] = React.useState(FIRST_ID)
  const [status, setStatus] = React.useState<"loading" | "ready" | "error">(
    "loading"
  )
  const [sketch, setSketch] = React.useState<Sketch | null>(null)
  const [hasSwitched, setSwitched] = React.useState(false)
  // The open one as it was last saved, and how to read what was drawn since.
  const latest = React.useRef<Sketch | null>(null)
  const unread = React.useRef<(() => Drawing) | null>(null)
  const timer = React.useRef<ReturnType<typeof setTimeout> | null>(null)

  React.useEffect(() => {
    let isCurrent = true
    listSketches().then(
      (list) => {
        if (isCurrent) setSketches(list)
      },
      // The open one still works; the menu offers only that one and a new one.
      () => {}
    )
    return () => {
      isCurrent = false
    }
  }, [])

  React.useEffect(() => {
    if (status !== "loading") return
    let isCurrent = true
    loadSketch(openId).then(
      (loaded) => {
        if (!isCurrent) return
        latest.current = loaded
        setSketch(loaded)
        setStatus("ready")
      },
      () => {
        if (isCurrent) setStatus("error")
      }
    )
    return () => {
      isCurrent = false
    }
  }, [openId, status])

  const save = (next: Sketch) => {
    saveSketch(next).catch(onSaveError)
  }

  /** The open sketch with everything drawn on it so far. */
  const readLatest = () => {
    if (timer.current !== null) clearTimeout(timer.current)
    timer.current = null
    if (latest.current && unread.current) {
      const { nodes, edges } = unread.current()
      latest.current = { ...latest.current, nodes, edges }
    }
    unread.current = null
    return latest.current
  }

  /** Saves now what was waiting for the hand to rest. */
  const flush = () => {
    const isWaiting = unread.current !== null
    const next = readLatest()
    if (isWaiting && next) save(next)
  }
  const flushLatest = React.useEffectEvent(flush)
  React.useEffect(() => () => flushLatest(), [])

  const show = (next: Sketch) => {
    flush()
    latest.current = next
    setSketch(next)
    setSwitched(true)
    setOpenId(next.id)
    setStatus("ready")
  }

  const summary = sketches.find(({ id }) => id === openId)
  return {
    sketches,
    openId,
    status,
    sketch: status === "ready" ? sketch : null,
    /** Its name is known before the drawing is here. */
    name: summary?.name ?? sketch?.name ?? "",
    /** Whether another one was opened since the first. */
    hasSwitched,
    retry: () => setStatus("loading"),
    open: (id: string) => {
      if (id === openId) return
      flush()
      latest.current = null
      setSketch(null)
      setSwitched(true)
      setOpenId(id)
      setStatus("loading")
    },
    create: () => {
      const added: Sketch = {
        id: `sketch-${Date.now().toString(36)}`,
        name: getNewName(sketches),
        nodes: [],
        edges: [],
      }
      setSketches((list) => [...list, { id: added.id, name: added.name }])
      show(added)
      save(added)
    },
    rename: (name: string) => {
      setSketches((list) =>
        list.map((item) => (item.id === openId ? { ...item, name } : item))
      )
      const current = readLatest()
      if (!current) return
      latest.current = { ...current, name }
      save(latest.current)
    },
    /** Deletes the open one for the next in the list. Returns what undoes it. */
    remove: () => {
      const removed = readLatest()
      const next = sketches.find(({ id }) => id !== openId)
      if (!removed || !next) return null
      setSketches((list) => list.filter(({ id }) => id !== removed.id))
      latest.current = null
      setSketch(null)
      setSwitched(true)
      setOpenId(next.id)
      setStatus("loading")
      deleteSketch(removed.id).catch(onSaveError)
      return () => {
        setSketches((list) => [...list, { id: removed.id, name: removed.name }])
        show(removed)
        save(removed)
      }
    },
    /** Call it as the drawing changes; it's saved once the hand rests. */
    change: (read: () => Drawing) => {
      unread.current = read
      if (timer.current !== null) clearTimeout(timer.current)
      timer.current = setTimeout(flush, SAVE_AFTER)
    },
  }
}

export type SketchesController = ReturnType<typeof useSketches>
