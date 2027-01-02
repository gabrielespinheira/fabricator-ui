import * as React from "react"

type Callbacks = Record<string, (...args: never[]) => unknown>

/**
 * The same callbacks, through a stand-in that can let go of them. At module
 * level, so a stand-in holds nothing but its own target.
 */
export function createReleasedCallbacks<T extends Callbacks>(
  names: readonly (keyof T & string)[]
) {
  let target: T | null = null
  return {
    callbacks: Object.fromEntries(
      names.map((name) => [
        name,
        (...args: never[]) => target?.[name]?.(...args),
      ])
    ) as T,
    hold: (next: T) => {
      target = next
    },
    release: () => {
      target = null
    },
  }
}

/**
 * What a worklet calls back with `runOnJS`. The UI thread's runtime keeps the
 * functions it was given until it next collects its garbage, which can be never,
 * and a component's own functions keep everything that component could see: its
 * rows, its props, the screen it was on. These stay the same from render to
 * render, call the newest ones, and let go of them on unmount.
 */
export function useReleasedCallbacks<T extends Callbacks>(callbacks: T): T {
  const [released] = React.useState(() =>
    createReleasedCallbacks<T>(Object.keys(callbacks))
  )
  React.useLayoutEffect(() => {
    released.hold(callbacks)
  })
  React.useLayoutEffect(() => released.release, [released])
  return released.callbacks
}
