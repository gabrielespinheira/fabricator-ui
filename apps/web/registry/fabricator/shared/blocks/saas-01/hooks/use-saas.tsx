"use client"

import * as React from "react"

import { createSaasState } from "@/registry/bases/__base__/blocks/saas-01/lib/saas-data"
import {
  type SaasAction,
  type SaasApp,
  saasReducer,
  type SaasState,
} from "@/registry/bases/__base__/blocks/saas-01/lib/saas-model"
import { toast } from "@/registry/bases/__base__/ui/toast"

type SaasContextValue = {
  state: SaasState
  dispatch: React.Dispatch<SaasAction>
  /** Shows an app, on one of its records when there is an id. */
  open: (app: SaasApp, recordId?: string) => void
}

const SaasContext = React.createContext<SaasContextValue | null>(null)

/** Holds the workspace's records for every app in the block. */
export function SaasProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = React.useReducer(saasReducer, undefined, () =>
    createSaasState(new Date())
  )
  const value = React.useMemo<SaasContextValue>(
    () => ({
      state,
      dispatch,
      open: (app, recordId) => dispatch({ type: "open", app, recordId }),
    }),
    [state]
  )
  return <SaasContext value={value}>{children}</SaasContext>
}

export function useSaas() {
  const context = React.useContext(SaasContext)
  if (!context) throw new Error("useSaas needs a SaasProvider above it")
  return context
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
