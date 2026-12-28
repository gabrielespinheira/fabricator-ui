// Adapted from shadcn/ui (MIT). See LICENSE.md and NOTICE.md.
import * as React from "react"

import { startFrames } from "@/registry/bases/__base__/lib/frame-scheduler"

function useLatest<T>(value: T) {
  const ref = React.useRef(value)

  ref.current = value

  return ref
}

export { useLatest }

// Coalesce observer notifications with the other components on the page.
export function onNextFrame(run: () => void) {
  return startFrames({
    write() {
      run()
      return false
    },
  })
}
