import * as React from "react"
import { IconProvider } from "@fabricator-ui/icons-react-native"
import { PortalHost } from "@rn-primitives/portal"
import { useWindowDimensions } from "react-native"
import { GestureHandlerRootView } from "react-native-gesture-handler"
import { KeyboardProvider } from "react-native-keyboard-controller"
import { SafeAreaListener } from "react-native-safe-area-context"
import { ScopedVariables, Uniwind, useCSSVariable } from "uniwind"

import { ICON_STYLES } from "@/registry/fabricator/icon-style"
import {
  type LabelSet,
  LocaleProvider,
} from "@/registry/fabricator/shared/lib/locale"
import {
  type Theme,
  type ThemeInput,
  themeToString,
} from "@/registry/fabricator/theme"
import {
  applyLook,
  getAppliedLook,
  patchLook,
  subscribeToLook,
} from "@/registry/native/lib/apply-look"
import {
  getDensityName,
  getDeviceVariables,
} from "@/registry/native/lib/density-scale"
import { markGesture } from "@/registry/native/lib/feedback"
import { parseNumber } from "@/registry/native/lib/motion-tokens"
import { type NetworkMode, setNetworkMode } from "@/registry/native/lib/network"

const NO_VARIABLES = {}

/** The theme in use, and `setTheme` to change part of it; what a patch leaves out keeps its value. */
function useTheme() {
  const theme = React.useSyncExternalStore(
    subscribeToLook,
    getAppliedLook,
    getAppliedLook
  )
  return { theme, setTheme: patchLook as (patch: ThemeInput) => void }
}

/**
 * Resolve the theme for this window, including corners proportional to
 * the control height. The scope stays
 * mounted with nothing in it: a wrapper that came and went with a density
 * change or a resized window would remount the whole app, and lose its state.
 */
function DeviceDensity({ children }: { children?: React.ReactNode }) {
  const { width } = useWindowDimensions()
  const { theme } = useTheme()
  const base = getDensityName(parseNumber(useCSSVariable("--density-36"), 36))
  const variables = React.useMemo(
    () => getDeviceVariables(base, theme.radius, width) ?? NO_VARIABLES,
    [base, theme.radius, width]
  )
  return <ScopedVariables variables={variables}>{children}</ScopedVariables>
}

/** Draws every icon below in the theme's style; a component's own `variant` wins. */
function ThemeIcons({ children }: { children?: React.ReactNode }) {
  const index = parseNumber(useCSSVariable("--icon-style"), 0)
  return <IconProvider variant={ICON_STYLES[index]}>{children}</IconProvider>
}

/**
 * Applies `theme` in the first render, before anything reads the variables,
 * and again when it changes. A `setTheme` patch stays until `theme` changes.
 */
function useApplyTheme(theme: Theme | undefined) {
  const key = theme ? themeToString(theme) : undefined
  const isFirstRender = React.useRef(true)
  if (isFirstRender.current) {
    isFirstRender.current = false
    if (theme && themeToString(getAppliedLook()) !== key) applyLook(theme)
  }
  React.useEffect(() => {
    if (theme && themeToString(getAppliedLook()) !== key) applyLook(theme)
    // `key` stands for `theme`: a new object with the same values is no change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
}

/**
 * What a React Native app needs once at its root, where a web page has the
 * document: the theme, gestures, the keyboard, safe-area classes, the sizes for
 * this device, and the place overlays render.
 */
function FabricatorRoot({
  theme,
  colorScheme,
  network = "auto",
  locale,
  labels,
  children,
}: {
  /** From `defineTheme` in fabricator.theme.ts. Leave it out to keep the stylesheet's. */
  theme?: Theme
  /** Light, dark or the system's. Leave it out to set it yourself. */
  colorScheme?: "light" | "dark" | "system"
  /**
   * Whether to spare the connection: `lite` fetches no media until it is
   * asked for and stops decorative loops. `auto` is `full` here: React Native
   * doesn't report a metered connection, so pass what your app knows.
   */
  network?: NetworkMode
  /** A BCP 47 tag for every date, number and time: "pt-BR". `en-US` when unset. */
  locale?: string
  /** Words by component: `[translate(CONTROL_LABELS, { close: "Fechar" })]`. */
  labels?: readonly LabelSet[]
  children?: React.ReactNode
}) {
  useApplyTheme(theme)
  React.useEffect(() => {
    if (colorScheme) Uniwind.setTheme(colorScheme)
  }, [colorScheme])
  React.useLayoutEffect(() => setNetworkMode(network), [network])
  return (
    <GestureHandlerRootView
      data-slot="fabricator-root"
      style={{ flex: 1 }}
      // Sees every touch on its way down, and takes none of them.
      onStartShouldSetResponderCapture={() => {
        markGesture()
        return false
      }}
    >
      {/* Preloading the keyboard holds the main thread for most of a launch.
          The first field to take focus loads it. */}
      <KeyboardProvider preload={false}>
        <SafeAreaListener
          onChange={({ insets }) => {
            Uniwind.updateInsets(insets)
          }}
          style={{ flex: 1 }}
        >
          <DeviceDensity>
            <ThemeIcons>
              <LocaleProvider locale={locale} labels={labels}>
                {children}
                <PortalHost />
              </LocaleProvider>
            </ThemeIcons>
          </DeviceDensity>
        </SafeAreaListener>
      </KeyboardProvider>
    </GestureHandlerRootView>
  )
}

export { FabricatorRoot, useTheme }
