"use client"

import * as React from "react"

import {
  useSaas,
  useSaasQuery,
} from "@/registry/bases/__base__/blocks/saas-01/hooks/use-saas"
import {
  createAnalytics,
  type SaasPeriod,
} from "@/registry/bases/__base__/blocks/saas-01/lib/saas-analytics-data"
import { loadSaas } from "@/registry/bases/__base__/blocks/saas-01/lib/saas-api"
import { type SaasNotify } from "@/registry/bases/__base__/blocks/saas-01/lib/saas-model"

/** The numbers for a period, and which one is on its way. */
export function useSaasAnalytics(notify: SaasNotify) {
  const { state } = useSaas()
  const { isLoading } = useSaasQuery("analytics")
  const [period, setPeriod] = React.useState<SaasPeriod>(30)
  // The last period that arrived: its charts stay, dimmed, until the next one.
  const [shown, setShown] = React.useState(period)
  const isRefreshing = period !== shown
  const data = React.useMemo(
    () => createAnalytics(state.today, shown),
    [state.today, shown]
  )
  const report = React.useEffectEvent(notify)

  React.useEffect(() => {
    if (!isRefreshing) return
    let isCurrent = true
    loadSaas("analytics").then(
      () => {
        if (isCurrent) setShown(period)
      },
      () => {
        if (!isCurrent) return
        setPeriod(shown)
        report(`The last ${period} days didn’t load. Try again.`)
      }
    )
    return () => {
      isCurrent = false
    }
  }, [isRefreshing, period, shown])

  return { data, period, setPeriod, shown, isLoading, isRefreshing }
}
