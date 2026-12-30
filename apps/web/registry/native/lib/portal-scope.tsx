// What a portal leaves behind with the React tree: the density and the
// language around the component that opened it. Read both outside the portal
// and set them again inside it.
import * as React from "react"

import {
  LocaleScope,
  useLocaleScope,
} from "@/registry/fabricator/shared/lib/locale"
import {
  type Density,
  DensityScope,
  useDensity,
} from "@/registry/native/ui/density"

type PortalScopeValue = {
  density: Density | undefined
  locale: ReturnType<typeof useLocaleScope>
}

function usePortalScope(): PortalScopeValue {
  return { density: useDensity(), locale: useLocaleScope() }
}

function PortalScope({
  density,
  locale,
  children,
}: PortalScopeValue & { children?: React.ReactNode }) {
  return (
    <LocaleScope value={locale}>
      <DensityScope density={density}>{children}</DensityScope>
    </LocaleScope>
  )
}

export { PortalScope, usePortalScope, type PortalScopeValue }
