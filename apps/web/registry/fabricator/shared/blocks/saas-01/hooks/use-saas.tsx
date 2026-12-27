"use client"

import * as React from "react"

import {
  HOME_QUERIES,
  loadSaas,
  type SaasQuery,
} from "@/registry/bases/__base__/blocks/saas-01/lib/saas-api"
import { createSaasState } from "@/registry/bases/__base__/blocks/saas-01/lib/saas-data"
import {
  type SaasAction,
  type SaasApp,
  saasReducer,
  type SaasState,
} from "@/registry/bases/__base__/blocks/saas-01/lib/saas-model"
import { toast } from "@/registry/bases/__base__/ui/toast"

type Answers = Partial<Record<SaasQuery, "ready" | "failed">>

type SaasContextValue = {
  state: SaasState
  dispatch: React.Dispatch<SaasAction>
  /** Shows an app, on one of its records when there is an id. */
  open: (app: SaasApp, recordId?: string) => void
  answers: Answers
  /** Asks once: what has arrived, or is on its way, isn't asked for again. */
  request: (query: SaasQuery) => void
  retry: (query: SaasQuery) => void
}

const SaasContext = React.createContext<SaasContextValue | null>(null)

/** Holds the workspace's records for every app in the block. */
export function SaasProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = React.useReducer(saasReducer, undefined, () =>
    createSaasState(new Date())
  )
  const [answers, setAnswers] = React.useState<Answers>({})
  const asked = React.useRef(new Set<SaasQuery>())

  const request = React.useCallback((query: SaasQuery) => {
    if (asked.current.has(query)) return
    asked.current.add(query)
    const settle = (answer: "ready" | "failed" | undefined) =>
      setAnswers((current) => ({ ...current, [query]: answer }))
    loadSaas(query).then(
      () => settle("ready"),
      () => settle("failed")
    )
  }, [])
  const retry = React.useCallback(
    (query: SaasQuery) => {
      asked.current.delete(query)
      setAnswers((current) => ({ ...current, [query]: undefined }))
      request(query)
    },
    [request]
  )

  const value = React.useMemo<SaasContextValue>(
    () => ({
      state,
      dispatch,
      open: (app, recordId) => dispatch({ type: "open", app, recordId }),
      answers,
      request,
      retry,
    }),
    [state, answers, request, retry]
  )
  return <SaasContext value={value}>{children}</SaasContext>
}

export function useSaas() {
  const context = React.useContext(SaasContext)
  if (!context) throw new Error("useSaas needs a SaasProvider above it")
  return context
}

/**
 * Asks for a screen's records the first time it shows, and says where they
 * are. They stay for the visit, so opening the screen again is instant.
 */
export function useSaasQuery(query: SaasQuery) {
  const { answers, request, retry } = useSaas()
  React.useEffect(() => request(query), [query, request])
  return {
    isLoading: answers[query] === undefined,
    hasFailed: answers[query] === "failed",
    retry: () => retry(query),
  }
}

/** Whether the open app still waits for records, for its header and status. */
export function useIsAppLoading() {
  const { state, answers } = useSaas()
  const queries = state.app === "home" ? HOME_QUERIES : [state.app]
  return queries.some((query) => answers[query] === undefined)
}

/** Reports a change in a toast, with a way back when there is one. */
export function notifySaas(
  title: string,
  action?: { label: string; onClick: () => void }
) {
  toast.add({
    title,
    actionProps: action
      ? { children: action.label, onClick: action.onClick }
      : undefined,
  })
}
