// The website's use-billing-view, with the same API, for React Native. The
// website keeps the plans in the address's #plans, so the browser's Back
// leaves them, and reads the sample situation from ?state=. An app has no
// address: both are state here, and Android's back leaves the plans as the
// browser's Back does.
import * as React from "react"
import { BackHandler } from "react-native"

import { type BillingSample } from "@/registry/bases/__base__/blocks/billing-01/lib/billing-data"

export function useBillingSample() {
  return React.useState<BillingSample>("active")
}

export function useIsChangingPlan() {
  const [isChangingPlan, setChangingPlan] = React.useState(false)

  React.useEffect(() => {
    if (!isChangingPlan) return
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        setChangingPlan(false)
        return true
      }
    )
    return () => subscription.remove()
  }, [isChangingPlan])

  return {
    isChangingPlan,
    openPlans: React.useCallback(() => setChangingPlan(true), []),
    closePlans: React.useCallback(() => setChangingPlan(false), []),
  }
}
