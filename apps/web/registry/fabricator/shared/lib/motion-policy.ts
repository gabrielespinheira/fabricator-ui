"use client"

// How much a component may move, read once for the whole page: the system's
// Reduce Motion and Reduce Transparency settings, the theme's `data-motion`,
// and whether anyone can see the page. Components ask here and never call
// `matchMedia` themselves, so a setting changed mid-session reaches all of
// them.
import * as React from "react"

export type MotionPolicy = {
  /** Nothing should move: Reduce Motion, or the page's motion is off. */
  still: boolean
  /** The system asks for reduced motion. */
  reduced: boolean
  /** Surfaces may be see-through: the system doesn't ask for solid ones. */
  transparency: boolean
  /** The page is in the background. */
  hidden: boolean
}

const SERVER_POLICY: MotionPolicy = {
  still: false,
  reduced: false,
  transparency: true,
  hidden: false,
}

const QUERIES = {
  motion: "(prefers-reduced-motion: reduce)",
  transparency: "(prefers-reduced-transparency: reduce)",
}

const media = new Map<string, MediaQueryList>()
let mediaSource: typeof window.matchMedia | undefined

function getMedia(query: string) {
  if (typeof window === "undefined" || !window.matchMedia) return undefined
  // An app's tests swap matchMedia between cases: a kept answer would be the
  // last case's.
  if (mediaSource !== window.matchMedia) {
    mediaSource = window.matchMedia
    media.clear()
  }
  let list = media.get(query)
  if (!list) {
    list = window.matchMedia(query)
    media.set(query, list)
  }
  return list
}

/** The system asks for reduced motion. */
export function isMotionReduced() {
  return getMedia(QUERIES.motion)?.matches ?? false
}

/** `--motion-scale` as text: 1 when nothing sets it, 0 when motion is off. */
export function parseMotionScale(value: string) {
  const scale = Number.parseFloat(value)
  return Number.isFinite(scale) ? Math.max(0, scale) : 1
}

/** What durations are multiplied by at this element; 0 means don't move. */
export function getMotionScale(element: Element) {
  if (isMotionReduced()) return 0
  return parseMotionScale(
    getComputedStyle(element).getPropertyValue("--motion-scale")
  )
}

/** Whether motion is off at this element, by the system or by its theme. */
export function isMotionStill(element: Element | null | undefined) {
  return isMotionReduced() || (element != null && getMotionScale(element) === 0)
}

/** How a scripted scroll moves here: it jumps where nothing should move. */
export function getScrollBehavior(
  element: Element | null | undefined
): "instant" | "smooth" {
  return isMotionStill(element) ? "instant" : "smooth"
}

function readPolicy(): MotionPolicy {
  const reduced = isMotionReduced()
  return {
    reduced,
    still: reduced || isMotionStill(document.documentElement),
    transparency: !getMedia(QUERIES.transparency)?.matches,
    hidden: document.visibilityState === "hidden",
  }
}

let policy: MotionPolicy | null = null
let stopWatching: (() => void) | null = null
const listeners = new Set<() => void>()

function refresh() {
  const next = readPolicy()
  const previous = policy
  if (
    previous &&
    previous.still === next.still &&
    previous.reduced === next.reduced &&
    previous.transparency === next.transparency &&
    previous.hidden === next.hidden
  )
    return
  policy = next
  for (const listener of [...listeners]) listener()
}

function watch() {
  const lists = Object.values(QUERIES).flatMap((query) => getMedia(query) ?? [])
  for (const list of lists) list.addEventListener("change", refresh)
  document.addEventListener("visibilitychange", refresh)
  // Where the theme writes the page's speed (FabricatorRoot, /create).
  const root = new MutationObserver(refresh)
  root.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-motion", "style"],
  })
  return () => {
    for (const list of lists) list.removeEventListener("change", refresh)
    document.removeEventListener("visibilitychange", refresh)
    root.disconnect()
  }
}

/** The page's policy now. Without a subscriber it is read afresh. */
export function getMotionPolicy(): MotionPolicy {
  if (typeof document === "undefined") return SERVER_POLICY
  if (!stopWatching || !policy) return readPolicy()
  return policy
}

/** Calls back when any part of the policy changes. One set of listeners serves the page. */
export function subscribeToMotionPolicy(listener: () => void) {
  listeners.add(listener)
  if (!stopWatching) {
    policy = readPolicy()
    stopWatching = watch()
  }
  return () => {
    listeners.delete(listener)
    if (listeners.size > 0) return
    stopWatching?.()
    stopWatching = null
    policy = null
  }
}

function getSnapshot() {
  policy ??= readPolicy()
  return policy
}

const getServerSnapshot = () => SERVER_POLICY

/** The page's motion policy; renders again when it changes. */
export function useMotionPolicy(): MotionPolicy {
  return React.useSyncExternalStore(
    subscribeToMotionPolicy,
    getSnapshot,
    getServerSnapshot
  )
}

const scopeListeners = new Set<() => void>()
let stopScopes: (() => void) | null = null

/**
 * Calls back when motion may have changed anywhere on the page: the policy,
 * or a `data-motion` on any region. For a component that reads its own
 * element's tokens and holds on to them.
 */
export function subscribeToMotionScopes(listener: () => void) {
  scopeListeners.add(listener)
  if (!stopScopes) {
    const run = () => {
      for (const listener of [...scopeListeners]) listener()
    }
    const stopPolicy = subscribeToMotionPolicy(run)
    const root = document.documentElement
    const regions = new MutationObserver(run)
    regions.observe(root, {
      subtree: true,
      attributes: true,
      attributeFilter: ["data-motion"],
    })
    const theme = new MutationObserver(run)
    theme.observe(root, { attributes: true, attributeFilter: ["style"] })
    stopScopes = () => {
      stopPolicy()
      regions.disconnect()
      theme.disconnect()
    }
  }
  return () => {
    scopeListeners.delete(listener)
    if (scopeListeners.size > 0) return
    stopScopes?.()
    stopScopes = null
  }
}

type Watched = { isOnScreen: boolean; isActive: boolean; notify: Set<Notify> }
type Notify = (isActive: boolean) => void

const watched = new Map<Element, Watched>()
let screenObserver: IntersectionObserver | null = null
let stopPolicy: (() => void) | null = null

function settle(entry: Watched) {
  const isActive = entry.isOnScreen && !getMotionPolicy().hidden
  if (isActive === entry.isActive) return
  entry.isActive = isActive
  for (const notify of [...entry.notify]) notify(isActive)
}

/**
 * Whether anyone can see the element: on screen, in a page that isn't in the
 * background. Calls back on every change, first with `true` once it is seen.
 * One observer serves every element, and ambient motion runs only between a
 * `true` and the next `false`.
 */
export function watchActivity(element: Element, notify: Notify) {
  screenObserver ??= new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      const entry = watched.get(target)
      if (!entry) continue
      entry.isOnScreen = isIntersecting
      settle(entry)
    }
  })
  stopPolicy ??= subscribeToMotionPolicy(() => {
    for (const entry of [...watched.values()]) settle(entry)
  })
  let entry = watched.get(element)
  if (!entry) {
    entry = { isOnScreen: false, isActive: false, notify: new Set() }
    watched.set(element, entry)
    screenObserver.observe(element)
  } else if (entry.isActive) {
    notify(true)
  }
  entry.notify.add(notify)
  return () => {
    const current = watched.get(element)
    if (!current?.notify.delete(notify) || current.notify.size > 0) return
    watched.delete(element)
    screenObserver?.unobserve(element)
    if (watched.size > 0) return
    screenObserver?.disconnect()
    screenObserver = null
    stopPolicy?.()
    stopPolicy = null
  }
}

/**
 * Marks an element `data-unseen` while nobody can see it, for a loop that CSS
 * runs: `[data-unseen] { animation-play-state: paused }`. Browsers keep
 * animating SVG parts and custom properties off screen, a restyle each frame.
 */
export function pauseUnseen(element: Element | null) {
  if (!element || typeof IntersectionObserver === "undefined") return () => {}
  element.setAttribute("data-unseen", "")
  const stop = watchActivity(element, (isActive) =>
    element.toggleAttribute("data-unseen", !isActive)
  )
  return () => {
    stop()
    element.removeAttribute("data-unseen")
  }
}
