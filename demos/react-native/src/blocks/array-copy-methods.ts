// The website's block models sort, reverse and splice with ES2023's copying
// array methods (messenger, assistant, calendar, settings, mail, members),
// which this demo's Hermes doesn't have. The ones it lacks are defined here,
// as the specification does them. The block viewer imports this module before
// any block loads, and importing it is what installs them.

export function toSorted<T>(
  items: readonly T[],
  compare?: (a: T, b: T) => number
) {
  return [...items].sort(compare)
}

export function toReversed<T>(items: readonly T[]) {
  return [...items].reverse()
}

export function toSpliced<T>(
  items: readonly T[],
  ...args: [start?: number, deleteCount?: number, ...added: T[]]
) {
  const copy = [...items]
  const [start, deleteCount, ...added] = args
  if (args.length === 0) return copy
  if (args.length === 1) copy.splice(start ?? 0)
  else copy.splice(start ?? 0, deleteCount ?? 0, ...added)
  return copy
}

export function findLast<T>(
  items: readonly T[],
  predicate: (item: T, index: number, items: readonly T[]) => unknown
) {
  for (let index = items.length - 1; index >= 0; index -= 1) {
    const item = items[index] as T
    if (predicate(item, index, items)) return item
  }
  return undefined
}

const methods: Record<string, (this: unknown[], ...args: never[]) => unknown> =
  {
    toSorted(this: unknown[], compare?: (a: unknown, b: unknown) => number) {
      return toSorted(this, compare)
    },
    toReversed(this: unknown[]) {
      return toReversed(this)
    },
    toSpliced(this: unknown[], ...args: [number?, number?, ...unknown[]]) {
      return toSpliced(this, ...args)
    },
    findLast(
      this: unknown[],
      predicate: (
        item: unknown,
        index: number,
        items: readonly unknown[]
      ) => unknown
    ) {
      return findLast(this, predicate)
    },
  }

for (const [name, method] of Object.entries(methods)) {
  if (typeof Reflect.get(Array.prototype, name) === "function") continue
  Object.defineProperty(Array.prototype, name, {
    value: method,
    writable: true,
    configurable: true,
  })
}
