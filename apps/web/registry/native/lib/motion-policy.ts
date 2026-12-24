// How still the app has to be, from one listener per system setting. The
// website's motion-policy, for React Native.

import * as React from "react"
import { AccessibilityInfo, AppState } from "react-native"
import { useReducedMotion as useReducedMotionAtLaunch } from "react-native-reanimated"

type Listener = () => void

function createSetting<Value>(
  initial: Value,
  connect: (set: (value: Value) => void) => () => void
) {
  let value = initial
  let disconnect: (() => void) | null = null
  const listeners = new Set<Listener>()
  return {
    get: () => value,
    subscribe(listener: Listener) {
      listeners.add(listener)
      disconnect ??= connect((next) => {
        if (next === value) return
        value = next
        for (const notify of [...listeners]) notify()
      })
      return () => {
        listeners.delete(listener)
        if (listeners.size > 0) return
        disconnect?.()
        disconnect = null
      }
    },
  }
}

// Unknown until the system answers: Reanimated read it at launch.
const reducedMotion = createSetting<boolean | null>(null, (set) => {
  const subscription = AccessibilityInfo.addEventListener(
    "reduceMotionChanged",
    set
  )
  void AccessibilityInfo.isReduceMotionEnabled().then(set)
  return () => subscription.remove()
})

const appActive = createSetting(
  AppState.currentState !== "background",
  (set) => {
    // iOS reports "inactive" behind the app switcher and a system alert,
    // where the app is still drawn.
    const update = () => set(AppState.currentState !== "background")
    update()
    const subscription = AppState.addEventListener("change", update)
    return () => subscription.remove()
  }
)

/** The system asks for reduced motion, live: Reanimated's hook reads it once. */
function useReducedMotion() {
  const atLaunch = useReducedMotionAtLaunch()
  return (
    React.useSyncExternalStore(
      reducedMotion.subscribe,
      reducedMotion.get,
      reducedMotion.get
    ) ?? atLaunch
  )
}

/** Whether the app is in front. Loops stop while it isn't. */
function useAppActive() {
  return React.useSyncExternalStore(
    appActive.subscribe,
    appActive.get,
    appActive.get
  )
}

export { useAppActive, useReducedMotion }
