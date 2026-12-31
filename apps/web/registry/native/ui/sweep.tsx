// Sweep: the screen changes behind a light that crosses it. It gathers where it
// was called from, opens over the old screen with the new one inside its front,
// and rests on the screen's edges while it fades.
//
// A native module photographs the old screen and keeps the picture on top while
// React mounts the new one under it. The sweep is worked out here, as numbers,
// before it starts. iOS plays it in the system's render server and Android in
// one view the GPU draws, so no JavaScript runs while it does.
//
// A call always makes its change. Where nothing should play (Reduce Motion, an
// app in the background, a build without the module) it makes it at once.
import * as React from "react"
import {
  SweepNative,
  type SweepNativeScreen,
} from "@fabricator-ui/sweep-native"
import { findNodeHandle, type NativeSyntheticEvent } from "react-native"
import { Uniwind } from "uniwind"

import {
  isPaletteColorName,
  isPaletteRole,
  PALETTE_COLORS,
  type PaletteColor,
  type PaletteHue,
  type PaletteRole,
} from "@/registry/fabricator/shared/lib/palette-model"
import {
  drawSweepRim,
  getRgbHue,
  getSweepLight,
  type SweepLight,
} from "@/registry/fabricator/shared/lib/sweep-light"
import {
  getSweepDust,
  getSweepHues,
  getSweepPlan,
  isSweepEdge,
  SWEEP_BOX,
  SWEEP_LONGEST_HOLD,
  SWEEP_OWN_PRESS,
  type SweepEdge,
} from "@/registry/fabricator/shared/lib/sweep-model"
import { oklchToHex } from "@/registry/fabricator/surface-tint"
import { parseNumber } from "@/registry/native/lib/motion-tokens"

/** Changes the screen. Returns a promise when it takes more than this call. */
type SweepChange = () => unknown

/** What a ref to a view holds, and a press event's `currentTarget`. */
type SweepView = NativeSyntheticEvent<unknown>["currentTarget"]

type SweepOptions = {
  /** The edge of the screen or the view the light opens from. Default: `"bottom"`. */
  from?: SweepEdge | SweepView | React.RefObject<SweepView | null> | null
  /** The light's colours; one brings its neighbours along. Default: `"primary"`. */
  colors?: PaletteColor | readonly PaletteColor[]
}

// The rim is one soft slope, so a small picture is enough of it.
const RIM_SIZE = 64
// The module's own limit on a photograph, for an app that never gets back to
// `sweep`. Chrome gives a page as long.
const LONGEST_RENDER = 4000
// How solid the new screen is round the front: it fades in under the light.
const EDGE = [
  { radius: 0.5, opacity: 1 },
  { radius: 0.55, opacity: 0.8 },
  { radius: 0.6, opacity: 0.4 },
  { radius: 0.66, opacity: 0 },
]

const readToken = (name: string) => Uniwind.getCSSVariable(name)
const isDark = () => Uniwind.currentTheme === "dark"
const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve))

/** The hue and chroma of a role's token, which native themes hold as hex. */
function readHue(role: PaletteRole): PaletteHue {
  const [, red, green, blue] =
    /^#(..)(..)(..)/.exec(String(readToken(`--${role}`))) ?? []
  if (!red || !green || !blue) return { hue: 0, chroma: 0 }
  return getRgbHue(
    Number.parseInt(red, 16),
    Number.parseInt(green, 16),
    Number.parseInt(blue, 16)
  )
}

/** Straight RGBA as the system's pictures hold it: colours times their alpha. */
function premultiply(pixels: ArrayLike<number>) {
  const result = new Uint8Array(pixels.length)
  for (let index = 0; index < pixels.length; index += 4) {
    const alpha = pixels[index + 3]!
    for (let channel = 0; channel < 3; channel++)
      result[index + channel] = (pixels[index + channel]! * alpha) / 255
    result[index + 3] = alpha
  }
  return result
}

type SweepLights = Record<"light" | "glow", SweepLight> &
  Record<"lightPixels" | "glowPixels", Uint8Array>

/** The last screen photographed. A sweep of another one was taken over. */
let latest: SweepNativeScreen | undefined

/** The last sweep's light: an app's sweeps nearly always look the same. */
let lights: { key: string; value: SweepLights } | undefined

function getLights(hues: PaletteHue[], isDark: boolean): SweepLights {
  const key = JSON.stringify([hues, isDark])
  if (lights?.key !== key) {
    const light = getSweepLight(hues, { isDark })
    const glow = getSweepLight(hues, { isDark, isGlow: true })
    const value = {
      light,
      glow,
      lightPixels: premultiply(light.data),
      glowPixels: premultiply(glow.data),
    }
    lights = { key, value }
  }
  return lights.value
}

/**
 * Changes the screen behind a light that crosses it. Resolves when the new
 * screen is whole, and rejects with what `change` threw.
 *
 * ```ts
 * sweep(() => setIsPaid(true), { from: event.currentTarget, colors: "green" })
 * ```
 */
async function sweep(
  change: SweepChange,
  { from = "bottom", colors = "primary" }: SweepOptions = {}
): Promise<void> {
  const duration =
    parseNumber(readToken("--motion-theme"), 700) *
    parseNumber(readToken("--motion-scale"), 1)
  const isEdge = isSweepEdge(from)
  const view =
    isEdge || from === null
      ? null
      : typeof from === "object" && "current" in from
        ? from.current
        : from
  if (!SweepNative || duration <= 0) {
    await change()
    return
  }
  const hues = getSweepHues(
    [colors].flat().map((color) => {
      if (isPaletteRole(color)) return readHue(color)
      return isPaletteColorName(color) ? PALETTE_COLORS[color] : color
    })
  )
  const photograph = SweepNative.capture({
    target: findNodeHandle(view) ?? null,
    longestHold: LONGEST_RENDER,
    ownPress: SWEEP_OWN_PRESS,
  }).catch(() => null)
  // Read now: the change may take the view away with the screen it is on.
  const box = view && typeof view === "object" && view.getBoundingClientRect()
  // Worked out while the screen is photographed. It is only done again when
  // the change turns the theme.
  getLights(hues, isDark())
  const screen = await photograph
  if (!screen) {
    await change()
    return
  }
  latest = screen
  const letGo = () => {
    if (latest === screen) void SweepNative?.cancel()
  }
  // It can't go off while React renders, so a slow screen keeps its light.
  const hold = setTimeout(letGo, SWEEP_LONGEST_HOLD)
  try {
    await change()
  } catch (error) {
    letGo()
    throw error
  } finally {
    clearTimeout(hold)
  }
  // React renders what was set in its next task, and the views mount by the
  // frame after that.
  await nextFrame()
  await nextFrame()
  if (latest !== screen) return

  // The system knows best where a view is, on a sheet for one. It doesn't know
  // a view that only does layout: React Native draws nothing for it.
  const { x, y } =
    screen.x === undefined && box && box.width > 0
      ? { x: box.x + box.width / 2, y: box.y + box.height / 2 }
      : screen
  const plan = getSweepPlan({
    from:
      x !== undefined && y !== undefined ? { x, y } : isEdge ? from : "bottom",
    width: screen.width,
    height: screen.height,
    duration,
  })
  const look = { hues, isDark: isDark() }
  const { light, glow, lightPixels, glowPixels } = getLights(hues, look.isDark)
  const getDust = (sheet: "near" | "far") =>
    getSweepDust(screen, { sheet, ...look }).map((speck) => ({
      x: speck.x,
      y: speck.y,
      size: speck.size,
      opacity: speck.opacity,
      color: oklchToHex(speck.lightness, speck.chroma, speck.hue),
    }))
  await SweepNative.play(
    {
      ...plan,
      ...plan.origin,
      box: SWEEP_BOX,
      edge: EDGE,
      nearDust: getDust("near"),
      farDust: getDust("far"),
      lightSize: { angles: light.angles, radii: light.radii },
      glowSize: { angles: glow.angles, radii: glow.radii },
    },
    lightPixels,
    glowPixels,
    premultiply(drawSweepRim(glow, hues, screen, RIM_SIZE))
  )
}

/**
 * `sweep` for a change that React finishes later and that returns nothing to
 * wait for, such as a route that loads its data as it renders.
 */
function useSweep() {
  const [isPending, startTransition] = React.useTransition()
  const onSettled = React.useRef<(() => void) | undefined>(undefined)
  React.useLayoutEffect(() => {
    if (!isPending) onSettled.current?.()
  }, [isPending])
  // The new screen may not have this component on it.
  React.useLayoutEffect(() => () => onSettled.current?.(), [])
  return React.useCallback((change: SweepChange, options?: SweepOptions) => {
    const run = async () => {
      await change()
    }
    return sweep(
      () =>
        new Promise<void>((resolve, reject) => {
          onSettled.current = resolve
          startTransition(() => run().catch(reject))
        }),
      options
    )
  }, [])
}

export { sweep, useSweep, type SweepOptions }
