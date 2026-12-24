"use client"

import * as React from "react"

import {
  createLocalThread,
  type LocalThread,
  type LocalThreadOptions,
} from "@/registry/bases/__base__/lib/local-thread"
import {
  getThreadPath,
  getThreadStatus,
  type ThreadController,
} from "@/registry/bases/__base__/lib/thread-model"

/**
 * A thread run in React state: every Thread feature, with the model call in
 * the app's hands. Drives the docs demos and the blocks, and fits the ACP,
 * Claude Agent SDK and Codex SDK adapters through `update`.
 */
function useLocalThread(options: LocalThreadOptions): ThreadController {
  const [thread] = React.useState<LocalThread>(() => createLocalThread(options))
  React.useEffect(() => {
    thread.setOptions(options)
  })
  React.useEffect(() => thread.dispose, [thread])

  const state = React.useSyncExternalStore(
    thread.subscribe,
    thread.getState,
    thread.getState
  )
  const messages = React.useMemo(() => getThreadPath(state.tree), [state.tree])
  const status = getThreadStatus(state)
  const hasLoader = options.loadEarlier !== undefined
  const hasQueue = options.queue !== false
  const { actions } = thread

  return React.useMemo(
    () => ({
      messages,
      status,
      queue: hasQueue ? state.queue : undefined,
      draft: state.draft,
      history: state.history,
      connection: state.connection,
      retryAt: state.retryAt,
      ...actions,
      loadEarlier: hasLoader ? actions.loadEarlier : undefined,
      removeQueued: hasQueue ? actions.removeQueued : undefined,
      sendQueuedNow: hasQueue ? actions.sendQueuedNow : undefined,
      recallQueued: hasQueue ? actions.recallQueued : undefined,
    }),
    [actions, hasLoader, hasQueue, messages, state, status]
  )
}

export { useLocalThread }
export type {
  LocalThreadOptions,
  LocalThreadRun,
} from "@/registry/bases/__base__/lib/local-thread"
