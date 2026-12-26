"use client"

import * as React from "react"
import type { AnimatedIconHandle } from "@fabricator-ui/icons/animated"
import type {
  AnimatedIconComponent,
  animatedImports,
} from "@fabricator-ui/icons/animated/preview"

/** Every animated icon's module by name, each loaded on demand. */
export type AnimatedLibrary = typeof animatedImports

/** Loads the index of animated icons once a view needs one. */
export function useAnimatedLibrary(isNeeded: boolean) {
  const [library, setLibrary] = React.useState<AnimatedLibrary | null>(null)
  React.useEffect(() => {
    if (!isNeeded || library) return
    let isCurrent = true
    void import("@fabricator-ui/icons/animated/preview").then((module) => {
      if (isCurrent) setLibrary(() => module.animatedImports)
    })
    return () => {
      isCurrent = false
    }
  }, [isNeeded, library])
  return library
}

const loaded = new Map<string, AnimatedIconComponent>()

/** The icon's own component, with the rig written or composed for it; null while it loads. */
function useAnimatedIcon(library: AnimatedLibrary, name: string) {
  const [icon, setIcon] = React.useState(() => ({
    name,
    component: loaded.get(name) ?? null,
  }))
  React.useEffect(() => {
    const cached = loaded.get(name)
    if (cached) {
      setIcon({ name, component: cached })
      return
    }
    const load = library[name]
    if (!load) return
    let isCurrent = true
    void load().then((component) => {
      loaded.set(name, component)
      if (isCurrent) setIcon({ name, component })
    })
    return () => {
      isCurrent = false
    }
  }, [library, name])
  return icon.name === name ? icon.component : null
}

/**
 * Starts when `isPlaying` turns on. A ref takes the icon off its own hover, so a whole
 * cell can be the target, and the keyboard can reach it. `fallback`, the static
 * drawing, stands in while the icon's module loads.
 */
export function AnimatedIconView({
  library,
  name,
  fallback,
  isPlaying,
  size,
  strokeWidth,
  playCount = 0,
  loop = false,
  open,
}: {
  library: AnimatedLibrary
  name: string
  fallback: React.ReactNode
  isPlaying: boolean
  size: number
  strokeWidth: number
  playCount?: number
  loop?: boolean
  open?: boolean
}) {
  const Icon = useAnimatedIcon(library, name)
  const handle = React.useRef<AnimatedIconHandle>(null)
  const lastPlayCount = React.useRef(0)
  const wasLooping = React.useRef(false)
  React.useEffect(() => {
    if (!Icon) return
    const frame = requestAnimationFrame(() => {
      const isReplay = lastPlayCount.current !== playCount
      if (isPlaying || isReplay) handle.current?.startAnimation()
      else if (wasLooping.current && loop) handle.current?.stopAnimation()
      wasLooping.current = isPlaying && loop
      lastPlayCount.current = playCount
    })
    return () => cancelAnimationFrame(frame)
  }, [Icon, isPlaying, loop, playCount])
  if (!Icon) return fallback
  return (
    <Icon
      ref={handle}
      size={size}
      strokeWidth={strokeWidth}
      loop={loop}
      open={open}
    />
  )
}
