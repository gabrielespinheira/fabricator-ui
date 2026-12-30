// Something new shows at once under an id made here. When the save answers
// with the server's, everything that named the first one follows it.

/**
 * What saving a change may resolve with: the server's id for each record that
 * was shown under a temporary one.
 */
type SaveResult = { ids?: Readonly<Record<string, string>> }

let count = 0

/**
 * An id for something new. Hermes, and a page served without HTTPS, have no
 * `randomUUID`; there it only has to be new in this app until the save answers.
 */
function createTemporaryId(prefix = "new"): string {
  const uuid = globalThis.crypto?.randomUUID?.()
  if (uuid) return uuid
  count += 1
  return `${prefix}-${Date.now().toString(36)}-${count}`
}

/** The ids a save resolved with, or none. */
function readSavedIds(result: unknown): [string, string][] {
  if (typeof result !== "object" || result === null || !("ids" in result))
    return []
  const { ids } = result
  if (typeof ids !== "object" || ids === null) return []
  return Object.entries(ids).filter(
    (entry): entry is [string, string] => typeof entry[1] === "string"
  )
}

/** `Promise.withResolvers`, which Hermes and older browsers don't have. */
function createDeferred() {
  let resolve: (landed: boolean) => void = () => {}
  const promise = new Promise<boolean>((settle) => {
    resolve = settle
  })
  return { promise, resolve }
}

export { createDeferred, createTemporaryId, readSavedIds, type SaveResult }
