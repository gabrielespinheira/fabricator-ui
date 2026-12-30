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
  /**
   * Frames a second this task wants, read on every frame. Tasks with the same
   * rate run on the same frames. Undefined is every frame.
   */
  rate?: () => number | undefined
}

type Running = FrameTask & {
  last: number | null
  elapsed: number
  /** Which of its rate's frames the task ran last. */
  slot: number
}

const running = new Set<Running>()
let request = 0

function schedule() {
  if (!request && running.size > 0) request = requestAnimationFrame(tick)
}

/** Whether a task's rate has a frame here. Slots count from zero for all. */
function isDue(task: Running, now: number) {
  const rate = task.rate?.()
  if (!rate || !(rate > 0)) return true
  // Half a millisecond of slack: a display's frames never land on the slot.
  const slot = Math.floor(((now + 0.5) * rate) / 1000)
  if (slot === task.slot && task.last !== null) return false
  task.slot = slot
  return true
}

function tick(now: number) {
  request = 0
  // A task added during this frame starts on the next one.
  const due = Array.from(running).filter((task) => isDue(task, now))
  const frames = due.map((task) => {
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
  const entry: Running = { ...task, last: null, elapsed: 0, slot: -1 }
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
