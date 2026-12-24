"use client"

// One requestAnimationFrame loop for everything scripted. Each frame runs
// every task's read, then every task's write, so two components animating at
// once never make the browser lay the page out twice. The loop stops when no
// task is left, and a task tied to an element waits while nobody can see it.
import { watchActivity } from "@/registry/bases/__base__/lib/motion-policy"

export type Frame = {
  /** The frame's timestamp, as `performance.now()` counts. */
  now: number
  /** Milliseconds since this task's last frame; 0 on its first, and on the first after a pause. */
  delta: number
  /** Milliseconds this task has run for, pauses left out. */
  elapsed: number
}

export type FrameTask = {
  /** Measures the DOM. Runs before any task writes. */
  read?: (frame: Frame) => void
  /** Draws. Return false to finish. */
  write: (frame: Frame) => boolean | void
}

type Running = FrameTask & { last: number | null; elapsed: number }

const running = new Set<Running>()
let request = 0

function schedule() {
  if (!request && running.size > 0) request = requestAnimationFrame(tick)
}

function tick(now: number) {
  request = 0
  // A task added during this frame starts on the next one.
  const frames = Array.from(running, (task) => {
    const delta = task.last === null ? 0 : Math.max(0, now - task.last)
    task.last = now
    task.elapsed += delta
    return { task, frame: { now, delta, elapsed: task.elapsed } }
  })
  // One task's error must not stop the others' loops.
  const errors: unknown[] = []
  const attempt = (task: Running, run: () => void) => {
    try {
      run()
    } catch (error) {
      running.delete(task)
      errors.push(error)
    }
  }
  for (const { task, frame } of frames)
    if (running.has(task)) attempt(task, () => task.read?.(frame))
  for (const { task, frame } of frames)
    if (running.has(task))
      attempt(task, () => {
        if (task.write(frame) === false) running.delete(task)
      })
  schedule()
  if (errors.length > 0) throw errors[0]
}

/**
 * Runs a task every frame until it finishes or the returned function stops
 * it. With `element`, only while that element is on screen in a visible page;
 * it picks up where it left off.
 */
export function startFrames(task: FrameTask, element?: Element | null) {
  const entry: Running = { ...task, last: null, elapsed: 0 }
  let isFinished = false
  entry.write = (frame) => {
    const result = task.write(frame)
    if (result === false) stop()
    return result
  }
  const resume = () => {
    entry.last = null
    running.add(entry)
    schedule()
  }
  const pause = () => {
    running.delete(entry)
  }
  let unwatch = () => {}
  function stop() {
    isFinished = true
    pause()
    unwatch()
  }
  if (element) {
    unwatch = watchActivity(element, (isActive) => {
      if (isFinished) return
      if (isActive) resume()
      else pause()
    })
  } else {
    resume()
  }
  return stop
}
