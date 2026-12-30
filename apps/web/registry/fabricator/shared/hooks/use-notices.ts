"use client"

// A component's notices, waiting for whoever shows them. Every one reaches
// `onNotice` first, and an app that returns `false` shows it itself.
import * as React from "react"

import {
  addNotice,
  type Notice,
  type NoticeHandler,
  runOnce,
} from "@/registry/bases/__base__/lib/notice-model"

function useNotices<Item extends Notice>(
  onNotice: NoticeHandler<Item> | undefined
) {
  const [notices, setNotices] = React.useState<readonly Item[]>([])
  const count = React.useRef(0)
  const taken = React.useRef(new Set<number>())
  const onNoticeRef = React.useRef(onNotice)
  React.useLayoutEffect(() => {
    onNoticeRef.current = onNotice
  })

  /** Tells the app, then whoever shows notices. Returns it unless the app took it. */
  const notify = React.useCallback((notice: Omit<Item, "id">) => {
    count.current += 1
    const { action } = notice
    const item = {
      ...notice,
      id: count.current,
      ...(action ? { action: { ...action, run: runOnce(action.run) } } : {}),
    } as Item
    if (onNoticeRef.current?.(item) === false) return undefined
    setNotices((current) => addNotice(current, item))
    return item
  }, [])

  const dismissNotice = React.useCallback((id: number) => {
    taken.current.add(id)
    setNotices((current) => {
      const rest = current.filter((notice) => notice.id !== id)
      return rest.length === current.length ? current : rest
    })
  }, [])

  /** `true` for the first to ask, so two views of one list show it once. */
  const claimNotice = React.useCallback(
    (id: number) => {
      if (taken.current.has(id)) return false
      dismissNotice(id)
      return true
    },
    [dismissNotice]
  )

  return { notices, notify, dismissNotice, claimNotice }
}

export { useNotices }
