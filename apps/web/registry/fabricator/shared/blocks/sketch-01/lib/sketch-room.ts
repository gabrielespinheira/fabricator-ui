import {
  type CanvasLivePort,
  type CanvasPerson,
} from "@/registry/bases/__base__/lib/canvas-live-model"
import { type CanvasPosition } from "@/registry/bases/__base__/lib/canvas-model"

// Colleagues who are already on a sketch, for a sample with nobody behind it.
// Each looks at a few things in turn and then stays where they are.

export type Visitor = {
  person: CanvasPerson & { id: string }
  /** Where they point, in turn, and what they pick there. */
  stops: readonly { at: CanvasPosition; nodeIds?: readonly string[] }[]
}

/** How long a pointer rests, how long it takes to the next, and its steps. */
const REST = 2600
const TRAVEL = 700
const STEPS = 14
/** Someone who does nothing still says that they're there. */
const BEAT = 4000

const ease = (share: number) =>
  share < 0.5 ? 4 * share ** 3 : 1 - (2 - 2 * share) ** 3 / 2

/** A room with those people in it. What you do there goes nowhere. */
export function createSampleRoom(
  visitors: readonly Visitor[] = []
): CanvasLivePort {
  return {
    send: () => {},
    subscribe({ message, status }) {
      const timers = new Set<ReturnType<typeof setTimeout>>()
      const wait = (run: () => void, delay: number) => {
        const timer = setTimeout(() => {
          timers.delete(timer)
          run()
        }, delay)
        timers.add(timer)
      }
      status("open")

      visitors.forEach(({ person, stops }, order) => {
        const tell = (at: CanvasPosition, nodeIds: readonly string[] = []) =>
          message({
            type: "presence",
            from: person.id,
            person,
            cursor: at,
            nodeIds,
            edgeIds: [],
            view: { x: at.x - 260, y: at.y - 200, width: 520, height: 400 },
          })
        const stay = (index: number) => {
          const stop = stops[index]
          if (!stop) return
          tell(stop.at, stop.nodeIds)
          if (stops[index + 1]) wait(() => travel(index, 1), REST)
          else wait(() => stay(index), BEAT)
        }
        const travel = (index: number, step: number) => {
          const from = stops[index]
          const to = stops[index + 1]
          if (!from || !to) return
          const share = ease(step / STEPS)
          tell({
            x: from.at.x + (to.at.x - from.at.x) * share,
            y: from.at.y + (to.at.y - from.at.y) * share,
          })
          wait(
            () => (step < STEPS ? travel(index, step + 1) : stay(index + 1)),
            TRAVEL / STEPS
          )
        }
        wait(() => stay(0), 300 + order * 900)
      })

      return () => {
        for (const timer of timers) clearTimeout(timer)
      }
    },
  }
}
