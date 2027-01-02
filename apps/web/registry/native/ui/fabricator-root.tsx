import * as React from "react"
import { PortalHost } from "@rn-primitives/portal"
import { cn } from "cn"
import { useColorScheme, useWindowDimensions, View } from "react-native"
import { GestureHandlerRootView } from "react-native-gesture-handler"
import { KeyboardProvider } from "react-native-keyboard-controller"
import { SafeAreaListener } from "react-native-safe-area-context"
import { Uniwind, useCSSVariable, useUniwind } from "uniwind"

import { getDensityVariables } from "@/registry/fabricator/density-variables"
import { getNativeScopeVariables } from "@/registry/fabricator/native-theme"
import { getNativeRadiusVariables } from "@/registry/fabricator/radius"
import {
  type LabelSet,
  LocaleProvider,
} from "@/registry/fabricator/shared/lib/locale"
import {
  DEFAULT_THEME,
  mergeTheme,
  scopeTheme,
  type Theme,
  type ThemeInput,
  themeToString,
} from "@/registry/fabricator/theme"
import {
  applyLook,
  fitLook,
  getAppliedLook,
  patchLook,
  subscribeToLook,
} from "@/registry/native/lib/apply-look"
import {
  getDensityName,
  getDensityTokens,
  getDeviceDensity,
  getDeviceVariables,
  type SizeDensity,
} from "@/registry/native/lib/density-scale"
import { markGesture } from "@/registry/native/lib/feedback"
import { parseNumber } from "@/registry/native/lib/motion-tokens"
import { type NetworkMode, setNetworkMode } from "@/registry/native/lib/network"
import {
  PortalHostContext,
  ScopeLookProvider,
  ThemeIcons,
  usePortalHost,
  useScopeLook,
} from "@/registry/native/lib/portal-scope"
import { DensityContext, useDensity } from "@/registry/native/ui/density"

type ThemeValue = { theme: Theme; setTheme: (patch: ThemeInput) => void }

/** The theme of the FabricatorScope around, if there is one. */
const ThemeContext = React.createContext<ThemeValue | null>(null)

/** The app's own theme, whatever part of it reads it. */
function useAppTheme() {
  return React.useSyncExternalStore(
    subscribeToLook,
    getAppliedLook,
    getAppliedLook
  )
}

/** The theme in use, and `setTheme` to change part of it; what a patch leaves out keeps its value. */
function useTheme(): ThemeValue {
  const scoped = React.useContext(ThemeContext)
  const theme = useAppTheme()
  return scoped ?? { theme, setTheme: patchLook }
}

/** The density the app's stylesheet draws, read before anything is written over it. */
let stylesheetDensity: SizeDensity | undefined

function readDensity() {
  return getDensityName(parseNumber(Uniwind.getCSSVariable("--density-36"), 36))
}

/** Sizes the look for a window this wide, corners in proportion to the control height. */
function fitWindow(width: number) {
  stylesheetDensity ??= readDensity()
  fitLook((look) =>
    getDeviceVariables(
      look?.density ?? stylesheetDensity!,
      (look ?? DEFAULT_THEME).radius,
      width
    )
  )
}

/** Keeps the sizes fit to the window: in the first render, before anything reads them, and as it changes. */
function useFitWindow() {
  const { width } = useWindowDimensions()
  const isFirstRender = React.useRef(true)
  if (isFirstRender.current) {
    isFirstRender.current = false
    fitWindow(width)
  }
  // A stylesheet reloaded in development draws its own sizes again.
  const [height, corner] = useCSSVariable(["--density-36", "--radius-control"])
  React.useLayoutEffect(() => fitWindow(width), [width, height, corner])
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
  useFitWindow()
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
          <ThemeIcons>
            <LocaleProvider locale={locale} labels={labels}>
              {children}
              <PortalHost />
            </LocaleProvider>
          </ThemeIcons>
        </SafeAreaListener>
      </KeyboardProvider>
    </GestureHandlerRootView>
  )
}

const NO_PATCH: ThemeInput = {}

/**
 * Where popups opened from a screen of its own draw. They place themselves in
 * the window, so it starts where the window does.
 */
function ScopePopups({ name }: { name: string }) {
  const ref = React.useRef<React.ComponentRef<typeof View>>(null)
  const [origin, setOrigin] = React.useState({ x: 0, y: 0 })
  return (
    <View
      ref={ref}
      data-slot="fabricator-scope-popups"
      pointerEvents="box-none"
      className="absolute inset-0"
      onLayout={() =>
        ref.current?.measure((_x, _y, _width, _height, pageX, pageY) =>
          setOrigin((current) =>
            current.x === pageX && current.y === pageY
              ? current
              : { x: pageX, y: pageY }
          )
        )
      }
    >
      <View
        pointerEvents="box-none"
        style={{
          position: "absolute",
          left: -origin.x,
          top: -origin.y,
          right: 0,
          bottom: 0,
        }}
      >
        <PortalHost name={name} />
      </View>
    </View>
  )
}

/**
 * A theme for one part of a screen: everything inside it, and every popup
 * opened from it, draws with that theme. `useTheme` inside reads and changes
 * this part's theme alone. It adds no view of its own unless it gets a
 * `className`, a `style` or a `container`.
 */
function FabricatorScope({
  theme: given = NO_PATCH,
  colorScheme,
  container,
  className,
  style,
  children,
  ...props
}: React.ComponentProps<typeof View> & {
  /** What changes here: a patch over the theme around it, or a whole theme from `defineTheme`. */
  theme?: Theme | ThemeInput
  /** Light, dark or the system's. Leave it out to follow what is around it. */
  colorScheme?: "light" | "dark" | "system"
  /**
   * `self` draws the popups opened from here in this view. A native modal
   * screen covers FabricatorRoot's, so wrap its content in one with `self`.
   */
  container?: "self"
}) {
  const app = useAppTheme()
  const around = React.useContext(ThemeContext)?.theme ?? app
  const outer = useScopeLook()
  const { theme: current } = useUniwind()
  const system = useColorScheme()
  const { width } = useWindowDimensions()
  const outerDensity = useDensity()
  const outerHost = usePortalHost()
  const ownHost = React.useId()
  const controlHeight = parseNumber(useCSSVariable("--density-36"), 36)

  const key = JSON.stringify(given)
  const [state, setState] = React.useState({ key, given, changes: NO_PATCH })
  // A new `theme` replaces whatever setTheme changed; the same values don't.
  if (state.key !== key) setState({ key, given, changes: NO_PATCH })

  const scheme =
    (colorScheme === "system" ? system : colorScheme) ??
    outer?.scheme ??
    current
  const mode = scheme === "dark" ? "dark" : "light"

  const { theme, density, look } = React.useMemo(() => {
    const patched =
      "colors" in state.given
        ? mergeTheme(state.given, state.changes)
        : { ...state.given, ...state.changes }
    const scoped = scopeTheme(around, patched)
    const named = scoped.attributes["data-density"] && scoped.theme.density
    const density = named && (getDeviceDensity(named, width) ?? named)
    const tokens = getDensityTokens(density || getDensityName(controlHeight))
    return {
      theme: scoped.theme,
      density: density || undefined,
      look: {
        scheme: mode,
        variables: {
          ...outer?.variables,
          ...getNativeScopeVariables(mode, scoped.theme, app, outer?.variables),
          ...(density && getDensityVariables(tokens)),
          // Corners are proportional to the controls they are on.
          ...((density || scoped.attributes["data-radius"]) &&
            getNativeRadiusVariables(scoped.theme.radius, tokens)),
        },
      } as const,
    }
  }, [
    app,
    around,
    controlHeight,
    mode,
    outer?.variables,
    state.changes,
    state.given,
    width,
  ])

  const context = React.useMemo<ThemeValue>(
    () => ({
      theme,
      setTheme: (patch) =>
        setState((current) => ({
          ...current,
          changes: { ...current.changes, ...patch },
        })),
    }),
    [theme]
  )
  const isOwnHost = container === "self"
  const isBox = isOwnHost || className !== undefined || style !== undefined
  return (
    <ThemeContext value={context}>
      <DensityContext value={density ?? outerDensity}>
        <PortalHostContext value={isOwnHost ? ownHost : outerHost}>
          <ScopeLookProvider look={look}>
            {isBox ? (
              <View
                data-slot="fabricator-scope"
                className={cn(isOwnHost && "flex-1", className)}
                style={style}
                {...props}
              >
                {children}
                {isOwnHost && <ScopePopups name={ownHost} />}
              </View>
            ) : (
              children
            )}
          </ScopeLookProvider>
        </PortalHostContext>
      </DensityContext>
    </ThemeContext>
  )
}

export { FabricatorRoot, FabricatorScope, useTheme }
