import { z } from "zod"

export const MAX_EXCEPTION_AGE_DAYS = 180

const exceptionSchema = z.object({
  name: z.string().regex(/^[a-z0-9-]+$/),
  reason: z.string().min(10),
  reviewed: z.iso.date(),
})

export const exceptionsSchema = z.object({
  $comment: z.string().optional(),
  /** Items left out of the bundle. */
  excluded: z.array(exceptionSchema),
  /** Bundled items none of whose docs examples convert to HTML. */
  withoutExamples: z.array(exceptionSchema),
})

export type Exceptions = z.infer<typeof exceptionsSchema>

export type RegistryEntry = { name: string; type: string }

const COMPONENT_TYPES = new Set(["registry:ui", "registry:component"])
/** Items packages/html/src/start.tsx loads to wrap islands for `<html data-density>` and `dir="rtl"`. */
export const RUNTIME_PROVIDER_ITEMS = new Set(["density", "direction"])

/** The registry items the HTML package bundles, and every problem with the exceptions list. */
export function selectItems(
  entries: readonly RegistryEntry[],
  exceptions: Exceptions,
  today: Date
) {
  const names = new Set(entries.map((entry) => entry.name))
  const excluded = new Set(exceptions.excluded.map((entry) => entry.name))
  const problems: string[] = []

  for (const [list, entriesOfList] of [
    ["excluded", exceptions.excluded],
    ["withoutExamples", exceptions.withoutExamples],
  ] as const) {
    for (const exception of entriesOfList) {
      if (!names.has(exception.name))
        problems.push(
          `exceptions.json ${list} names "${exception.name}", which the registry doesn't have. Remove it.`
        )
      const age =
        (today.getTime() - new Date(exception.reviewed).getTime()) / 86_400_000
      if (age > MAX_EXCEPTION_AGE_DAYS)
        problems.push(
          `exceptions.json ${list} "${exception.name}" was last reviewed ${exception.reviewed}. Check it still can't work in HTML, then update the date.`
        )
    }
  }

  const components = entries
    .filter(
      (entry) =>
        COMPONENT_TYPES.has(entry.type) ||
        RUNTIME_PROVIDER_ITEMS.has(entry.name)
    )
    .map((entry) => entry.name)
    .filter((name) => !excluded.has(name))
    .sort()
  const blocks = entries
    .filter((entry) => entry.type === "registry:block")
    .map((entry) => entry.name)
    .filter((name) => !excluded.has(name))
    .sort()
  return { components, blocks, problems }
}
