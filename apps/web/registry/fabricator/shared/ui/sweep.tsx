"use client"

// Sweep: the page changes behind a light that crosses the screen. It gathers
// where it was called from, opens over the old page with the new one inside its
// front, and rests on the screen's edges while it fades.
//
// The browser photographs the page before and after the change (a view
// transition) and its compositor does the rest: every layer is a still picture
// moved by transform and opacity, planned before it starts. No script, layout or
// paint runs while it plays, so a page busy mounting can't make it drop frames.
//
// A call always makes its change. Where nothing should play (reduced motion, a
// page nobody can see, no view transitions) it makes it at once.
import * as React from "react"
import { flushSync } from "react-dom"

import {
  getMotionPolicy,
  getMotionScale,
} from "@/registry/bases/__base__/lib/motion-policy"
import {
  isPaletteColorName,
  isPaletteRole,
  PALETTE_COLORS,
  type PaletteColor,
} from "@/registry/bases/__base__/lib/palette-model"
import {
  getSweepAnimations,
  getSweepArea,
  getSweepPlacement,
  getSweepStyles,
  hideSweepLayers,
  readHue,
  showSweepLayers,
  type SweepLayers,
} from "@/registry/bases/__base__/lib/sweep-layers"
import {
  getSweepHues,
  getSweepPlan,
  isSweepEdge,
  SWEEP_LONGEST_HOLD,
  SWEEP_OWN_PRESS,
  type SweepEdge,
} from "@/registry/bases/__base__/lib/sweep-model"

/** Changes the page. Returns a promise when it takes more than this call. */
type SweepChange = () => unknown

type SweepOptions = {
  /** The edge of the screen or the element the light opens from. Default: `"bottom"`. */
  from?: SweepEdge | Element | React.RefObject<Element | null> | null
  /** The light's colours; one brings its neighbours along. Default: `"primary"`. */
  colors?: PaletteColor | readonly PaletteColor[]
}

// Scrolled this far, in pixels. A resting trackpad drifts less.
const SCROLL_SLOP = 24
const DEFAULT_TIMING = 700

const CONTROLS =
  "a, button, input, select, textarea, summary, label, [role], [tabindex]"

/** Ends the sweep that is playing. */
let stopCurrent: (() => void) | undefined

function getMilliseconds(value: string) {
  const time = Number.parseFloat(value)
  if (!Number.isFinite(time)) return DEFAULT_TIMING
  return time * (value.trim().endsWith("ms") ? 1 : 1000)
}

/** Makes the change and waits until the page shows it. */
async function makeChange(change: SweepChange) {
  let result: unknown
  // The browser photographs the page as soon as this is over, so React can't
  // leave the update for later.
  flushSync(() => {
    result = change()
  })
  if (!(result instanceof Promise)) return
  await result
  // What was set after its last `await`, React renders in its next task.
  await new Promise((resolve) => setTimeout(resolve))
}

/**
 * Lets go of the page when someone uses it. The browser sends a press on a
 * photographed page to <html>, so its click is passed on to what it landed on.
 */
function watchInput(stop: () => void, signal: AbortSignal) {
  const start = performance.now()
  let scrolled = 0
  const passClick = (event: MouseEvent) => {
    if (event.target !== document.documentElement) return
    const control = document
      .elementFromPoint(event.clientX, event.clientY)
      ?.closest<HTMLElement>(CONTROLS)
    control?.focus()
    control?.click()
  }
  const listen = <Type extends "pointerdown" | "keydown" | "wheel">(
    type: Type,
    listener: (event: WindowEventMap[Type]) => void
  ) =>
    window.addEventListener(
      type,
      (event) => {
        if (performance.now() - start > SWEEP_OWN_PRESS) listener(event)
      },
      { capture: true, passive: true, signal }
    )
  listen("pointerdown", (event) => {
    if (!event.isTrusted) return
    stop()
    window.addEventListener("click", passClick, { capture: true, once: true })
  })
  listen("keydown", (event) => {
    if (!event.repeat) stop()
  })
  listen("wheel", (event) => {
    scrolled += Math.abs(event.deltaX) + Math.abs(event.deltaY)
    if (scrolled > SCROLL_SLOP) stop()
  })
}

/**
 * Changes the page behind a light that crosses the screen. Resolves when the
 * new page is whole, and rejects with what `change` threw.
 *
 * ```ts
 * sweep(() => setIsPaid(true), { from: event.currentTarget, colors: "green" })
 * ```
 */
async function sweep(
  change: SweepChange,
  { from = "bottom", colors = "primary" }: SweepOptions = {}
): Promise<void> {
  stopCurrent?.()
  const root = document.documentElement
  const element =
    from === null || isSweepEdge(from)
      ? null
      : "current" in from
        ? from.current
        : from
  // Read now: the change may take the element away with the page it is on.
  const scope = getComputedStyle(element ?? root)
  const timing =
    getMilliseconds(scope.getPropertyValue("--motion-theme")) *
    getMotionScale(element ?? root)
  const policy = getMotionPolicy()
  if (
    policy.hidden ||
    timing <= 0 ||
    typeof document.startViewTransition !== "function"
  ) {
    await change()
    return
  }

  const size = { width: window.innerWidth, height: window.innerHeight }
  const box = element?.getBoundingClientRect()
  const plan = getSweepPlan({
    from: box
      ? { x: box.left + box.width / 2, y: box.top + box.height / 2 }
      : isSweepEdge(from)
        ? from
        : "bottom",
    ...size,
    duration: timing,
  })
  const hues = getSweepHues(
    [colors].flat().map((color) => {
      if (isPaletteRole(color))
        return readHue(scope.getPropertyValue(`--${color}`))
      return isPaletteColorName(color) ? PALETTE_COLORS[color] : color
    })
  )
  const styles = getSweepStyles()
  // Not a <style> element: those need a nonce under a strict content policy.
  const sheet = new CSSStyleSheet()
  sheet.replaceSync(styles)
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet]
  root.dataset.sweep = "old"

  const input = new AbortController()
  let layers: SweepLayers | undefined
  let animations: Animation[] = []
  let isOver = false

  /** Gives the page back. After a whole sweep its light still rests on the edges. */
  const finish = (isWhole: boolean) => {
    if (isOver) return
    isOver = true
    if (stopCurrent === stop) stopCurrent = undefined
    clearTimeout(hold)
    input.abort()
    for (const animation of animations) animation.cancel()
    delete root.dataset.sweep
    document.adoptedStyleSheets = document.adoptedStyleSheets.filter(
      (other) => other !== sheet
    )
    if (layers) hideSweepLayers(layers, isWhole ? plan.rest : 0)
  }
  const stop = () => {
    finish(false)
    transition.skipTransition()
  }

  const transition = document.startViewTransition(async () => {
    await makeChange(change)
    clearTimeout(hold)
    if (isOver) return
    root.dataset.sweep = "new"
    layers = showSweepLayers({
      size,
      hues,
      isDark: document.body.closest(".dark") !== null,
    })
  })
  const hold = setTimeout(stop, SWEEP_LONGEST_HOLD)
  stopCurrent = stop
  watchInput(stop, input.signal)

  void transition.ready.then(
    () => {
      if (isOver) return
      const area = getSweepArea(root, size)
      sheet.replaceSync(styles + getSweepPlacement(plan.origin, area))
      // One clock for all of them: apart by a frame, they would tear. The
      // timeline's own time is still the last frame's, from before the change.
      const startTime = performance.now()
      animations = getSweepAnimations(plan, area).map(([part, keyframes]) => {
        const animation = root.animate(keyframes, {
          duration: plan.duration,
          fill: "both",
          pseudoElement: part,
        })
        animation.startTime = startTime
        return animation
      })
    },
    () => finish(false)
  )
  void transition.finished.then(
    // The browser ends one early when the window is resized, or another starts.
    () => finish(animations.every(({ playState }) => playState === "finished")),
    () => finish(false)
  )
  await transition.updateCallbackDone
  await transition.finished
}

/**
 * `sweep` for a change that React finishes later and that returns nothing to
 * wait for, such as Next.js's `router.push`.
 */
function useSweep() {
  const [isPending, startTransition] = React.useTransition()
  const onSettled = React.useRef<(() => void) | undefined>(undefined)
  React.useLayoutEffect(() => {
    if (!isPending) onSettled.current?.()
  }, [isPending])
  // The new page may not have this component on it.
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
