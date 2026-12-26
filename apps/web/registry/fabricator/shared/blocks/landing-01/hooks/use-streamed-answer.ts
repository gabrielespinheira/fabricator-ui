"use client"

import * as React from "react"

const THINKING_MS = 700
const TICK_MS = 40
const CHUNK = 5

/**
 * Plays an answer the way it arrives from a model, once it is in view. Replace
 * it with your own stream.
 */
export function useStreamedAnswer(id: string, answer: string) {
  const ref = React.useRef<HTMLDivElement>(null)
  const [hasBeenSeen, setBeenSeen] = React.useState(false)
  const [progress, setProgress] = React.useState({ id, length: 0 })
  const length = progress.id === id ? progress.length : 0

  React.useEffect(() => {
    const element = ref.current
    if (!element) return
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) setBeenSeen(true)
      },
      { threshold: 0.4 }
    )
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  React.useEffect(() => {
    if (!hasBeenSeen) return
    let typed = 0
    let timer = 0
    const start = window.setTimeout(() => {
      timer = window.setInterval(() => {
        typed = Math.min(typed + CHUNK, answer.length)
        setProgress({ id, length: typed })
        if (typed === answer.length) window.clearInterval(timer)
      }, TICK_MS)
    }, THINKING_MS)
    return () => {
      window.clearTimeout(start)
      window.clearInterval(timer)
    }
  }, [answer, hasBeenSeen, id])

  return { ref, text: answer.slice(0, length), isDone: length >= answer.length }
}
