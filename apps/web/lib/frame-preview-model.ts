/** Sent by a page in a preview frame once it has hydrated and laid out. */
export const FRAME_READY_MESSAGE = "fabricator-frame-ready"

export function isFrameReadyMessage(data: unknown) {
  return (
    typeof data === "object" &&
    data !== null &&
    "type" in data &&
    data.type === FRAME_READY_MESSAGE
  )
}

/**
 * How much a frame is scaled down: between `scaleFrom` and `minWidth` the
 * page renders at `minWidth` and shrinks to fit; narrower (a phone) or wider
 * it renders as is. A `minWidth` of 0 never scales.
 */
export function getFrameScale(
  width: number,
  { minWidth, scaleFrom }: { minWidth: number; scaleFrom: number }
) {
  if (width < scaleFrom || width >= minWidth) return 1
  return width / minWidth
}

export type FrameLoadState = "loading" | "loaded" | "ready"

/**
 * Where a frame's page already is when the parent starts listening. A frame
 * rendered on the server starts loading before the parent hydrates, so its
 * load event and ready message can both come and go unheard.
 */
export function getFrameLoadState({
  href,
  readyState,
  isPreviewReady,
}: {
  href: string
  readyState: DocumentReadyState
  isPreviewReady: boolean
}): FrameLoadState {
  if (isPreviewReady) return "ready"
  if (href === "about:blank" || readyState !== "complete") return "loading"
  return "loaded"
}
