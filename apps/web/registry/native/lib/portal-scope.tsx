// What a portal leaves behind with the React tree: the density, the language
// and the theme around the component that opened it. Read them outside the
// portal and set them again inside it.
import * as React from "react"
import { IconProvider } from "@fabricator-ui/icons-react-native"
import { ScopedTheme, ScopedVariables, useCSSVariable } from "uniwind"

import { ICON_STYLES } from "@/registry/fabricator/icon-style"
import {
  LocaleScope,
  useLocaleScope,
} from "@/registry/fabricator/shared/lib/locale"
import { parseNumber } from "@/registry/native/lib/motion-tokens"
import {
  type Density,
  DensityScope,
  useDensity,
} from "@/registry/native/ui/density"

/** A FabricatorScope's theme, as Uniwind reads it. */
type ScopeLook = {
  scheme: "light" | "dark"
  variables: Record<string, string | number>
}

type PortalScopeValue = {
  density: Density | undefined
  locale: ReturnType<typeof useLocaleScope>
  /** Nothing outside a FabricatorScope: FabricatorRoot's portal host has the app's theme. */
  look: ScopeLook | undefined
  /** The PortalHost popups draw in. FabricatorRoot's when unset. */
  hostName: string | undefined
}

const ScopeLookContext = React.createContext<ScopeLook | undefined>(undefined)
const PortalHostContext = React.createContext<string | undefined>(undefined)

/** Draws every icon below in the theme's style; a component's own `variant` wins. */
function ThemeIcons({ children }: { children?: React.ReactNode }) {
  const index = parseNumber(useCSSVariable("--icon-style"), 0)
  return <IconProvider variant={ICON_STYLES[index]}>{children}</IconProvider>
}

/** A scope's theme over everything inside it. */
function ScopeLookProvider({
  look,
  children,
}: {
  look: ScopeLook
  children?: React.ReactNode
}) {
  return (
    <ScopeLookContext value={look}>
      <ScopedTheme theme={look.scheme}>
        <ScopedVariables variables={look.variables}>
          <ThemeIcons>{children}</ThemeIcons>
        </ScopedVariables>
      </ScopedTheme>
    </ScopeLookContext>
  )
}

/** What a portal takes as its `hostName`. */
function usePortalHost() {
  return React.useContext(PortalHostContext)
}

function useScopeLook() {
  return React.useContext(ScopeLookContext)
}

function usePortalScope(): PortalScopeValue {
  return {
    density: useDensity(),
    locale: useLocaleScope(),
    look: useScopeLook(),
    hostName: usePortalHost(),
  }
}

function PortalScope({
  density,
  locale,
  look,
  hostName,
  children,
}: PortalScopeValue & { children?: React.ReactNode }) {
  const content = (
    <PortalHostContext value={hostName}>
      <DensityScope density={density}>{children}</DensityScope>
    </PortalHostContext>
  )
  return (
    <LocaleScope value={locale}>
      {look ? (
        <ScopeLookProvider look={look}>{content}</ScopeLookProvider>
      ) : (
        content
      )}
    </LocaleScope>
  )
}

export {
  PortalHostContext,
  PortalScope,
  ScopeLookProvider,
  ThemeIcons,
  usePortalHost,
  usePortalScope,
  useScopeLook,
  type PortalScopeValue,
  type ScopeLook,
}
