"use client"

import * as React from "react"

import {
  STORY_STEPS,
  type StoryStep,
} from "@/registry/bases/__base__/blocks/landing-01/lib/relate-data"

const STEP_MS = 5000

const isStoryStep = (value: unknown): value is StoryStep =>
  STORY_STEPS.some(({ id }) => id === value)

function subscribeToMotion(onChange: () => void) {
  const query = window.matchMedia("(prefers-reduced-motion: reduce)")
  query.addEventListener("change", onChange)
  return () => query.removeEventListener("change", onChange)
}

/**
 * The story's step. It moves on by itself while the window is in view, stops
 * for good once someone picks a step, and never starts with reduced motion.
 */
export function useRelateStory() {
  const ref = React.useRef<HTMLDivElement>(null)
  const [step, setStepState] = React.useState<StoryStep>("ask")
  const [isWanted, setWanted] = React.useState(true)
  const [isInView, setInView] = React.useState(false)
  const canPlay = React.useSyncExternalStore(
    subscribeToMotion,
    () => !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    () => true
  )
  const isPlaying = canPlay && isWanted

  React.useEffect(() => {
    const element = ref.current
    if (!element) return
    const observer = new IntersectionObserver(
      ([entry]) => setInView(entry?.isIntersecting ?? false),
      { threshold: 0.35 }
    )
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  React.useEffect(() => {
    if (!isPlaying || !isInView) return
    const timer = window.setTimeout(() => {
      const index = STORY_STEPS.findIndex(({ id }) => id === step)
      setStepState((STORY_STEPS[index + 1] ?? STORY_STEPS[0]).id)
    }, STEP_MS)
    return () => window.clearTimeout(timer)
  }, [isInView, isPlaying, step])

  return {
    ref,
    step,
    isPlaying,
    canPlay,
    setStep: (value: unknown) => {
      if (!isStoryStep(value)) return
      setWanted(false)
      setStepState(value)
    },
    togglePlaying: () => setWanted((wanted) => !wanted),
  }
}
