import * as React from "react"
import { useWindowDimensions } from "react-native"
import { ScopedVariables, useCSSVariable } from "uniwind"

import { getDensityVariables } from "@/registry/fabricator/density-variables"
import {
  getDensityName,
  getDensityTokens,
  getDeviceDensity,
  getSizeDensity,
  getXsSize,
  type SizeDensity,
} from "@/registry/native/lib/density-scale"
import { parseNumber } from "@/registry/native/lib/motion-tokens"

type Density = SizeDensity

const DensityContext = React.createContext<Density | undefined>(undefined)

const scopeVariables = new Map<Density, Record<string, number>>()

/** Worked out once for the app: every small button on a screen asks for the same ones. */
function getScopeVariables(density: Density) {
  let variables = scopeVariables.get(density)
  if (!variables) {
    variables = getDensityVariables(getDensityTokens(density))
    scopeVariables.set(density, variables)
  }
  return variables
}

/** A density's tokens for everything inside it, without changing the context. */
function DensityScope({
  density,
  children,
}: {
  density?: Density
  children?: React.ReactNode
}) {
  if (!density) return children
  return (
    <ScopedVariables variables={getScopeVariables(density)}>
      {children}
    </ScopedVariables>
  )
}

/**
 * Sets the density for everything inside it, including the menus, popovers and
 * sheets it opens: those leave the React tree, so they read `useDensity()` and
 * set their own scope. Without a density it changes nothing.
 */
function DensityProvider({
  density,
  children,
}: {
  density?: Density
  children?: React.ReactNode
}) {
  const inherited = useDensity()
  const { width } = useWindowDimensions()
  // Resolve a named region once. Portals and explicit control sizes use
  // DensityScope directly and must not apply the device adjustment again.
  const resolved = density && (getDeviceDensity(density, width) ?? density)
  return (
    <DensityContext value={resolved ?? inherited}>
      <DensityScope density={resolved}>{children}</DensityScope>
    </DensityContext>
  )
}

/** The nearest DensityProvider's resolved density; undefined outside one. */
function useDensity() {
  return React.use(DensityContext)
}

/**
 * What a control's `size` makes of the density around it: the density to pin it to,
 * if any, and the height of a control there. Call it outside the control's own scope.
 */
function useControlSize(size?: string | null) {
  const [controlHeight, iconSize, smallIconSize] = useCSSVariable([
    "--density-36",
    "--density-icon-16",
    "--density-icon-14",
  ])
  const around = getDensityName(parseNumber(controlHeight, 36))
  const density = getSizeDensity(size, around)
  return {
    density,
    height: getDensityTokens(density ?? around).space[36],
    icon: density
      ? getDensityTokens(density).icon[16]
      : parseNumber(iconSize, 16),
    /** The small step, for an auxiliary icon such as a trailing chevron. */
    smallIcon: density
      ? getDensityTokens(density).icon[14]
      : parseNumber(smallIconSize, 14),
    xs: getXsSize(around),
  }
}

export {
  DensityContext,
  DensityProvider,
  DensityScope,
  useControlSize,
  useDensity,
  type Density,
}
