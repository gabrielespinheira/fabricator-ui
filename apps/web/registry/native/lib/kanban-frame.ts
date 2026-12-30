// What a board's frame tells the parts inside it.
import * as React from "react"

type KanbanFrame = {
  /** `fill` takes the height it is given; columns scroll inside it. */
  fit: "content" | "fill"
  /** Room kept free at the foot, for something of the app's that floats. */
  bottomInset: number
}

const DEFAULT_FRAME: KanbanFrame = { fit: "content", bottomInset: 0 }

const KanbanFrameContext = React.createContext<KanbanFrame>(DEFAULT_FRAME)

function useKanbanFrame() {
  return React.use(KanbanFrameContext)
}

export { KanbanFrameContext, useKanbanFrame, type KanbanFrame }
