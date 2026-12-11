// Bases a release removed. Their registry URLs answer 410 with this message,
// so a CLI from before the removal says why it stopped (the current CLI stops
// on its own, see packages/cli/src/utils/config.ts).

import { absoluteUrl } from "@/lib/utils"

export const REMOVED_BASES = { radix: "Radix UI", aria: "React Aria" } as const
export type RemovedBase = keyof typeof REMOVED_BASES
export const REMOVED_BASES_VERSION = "0.12.0"
export const MIGRATION_GUIDE_PATH = "/docs/installation/migrate-to-base-ui"

export function isRemovedBase(value: string): value is RemovedBase {
  return Object.hasOwn(REMOVED_BASES, value)
}

export function getRemovedBaseMessage(base: RemovedBase, guideUrl: string) {
  const name = REMOVED_BASES[base]
  return `Fabricator UI ${REMOVED_BASES_VERSION} removed ${name}: web components are built on Base UI. Move the project to Base UI first: ${guideUrl}`
}

export function createRemovedBaseResponse(base: RemovedBase) {
  const message = getRemovedBaseMessage(base, absoluteUrl(MIGRATION_GUIDE_PATH))
  // `message` and `detail` are what registry clients print from an error body.
  return Response.json(
    { error: message, message, detail: message },
    { status: 410, headers: { "Cache-Control": "public, s-maxage=86400" } }
  )
}
