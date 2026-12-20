import type * as Playgrounds from "./playgrounds"

type PlaygroundsModule = typeof Playgrounds

let request: Promise<PlaygroundsModule> | undefined

/**
 * The playgrounds import every component they drive, so they load on demand:
 * on idle after the gallery paints, on a card hover, or when a dialog opens.
 * One request, kept; a failed one is forgotten so the next call retries.
 */
export function loadPlaygrounds() {
  request ??= import("./playgrounds").catch((error: unknown) => {
    request = undefined
    throw error
  })
  return request
}
