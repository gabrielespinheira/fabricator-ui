// What a Bottom Nav tab's badge shows, shared by React web and React Native.

/** `true` is a dot, a number a count, a string shows as it is. */
export type BottomNavBadge = boolean | number | string

export type BottomNavBadgeView =
  | { kind: "dot" }
  | { kind: "count"; text: string }

/** Counts past this read as "99+". */
const MAX_COUNT = 99

/**
 * The badge a tab draws: a dot for `true`, a whole count capped at 99+, or a
 * short string. Nothing to show (no badge, `false`, zero, a negative or
 * missing count, an empty string) is `undefined`.
 */
export function getBottomNavBadge(
  badge: BottomNavBadge | undefined
): BottomNavBadgeView | undefined {
  if (badge === true) return { kind: "dot" }
  if (typeof badge === "number") {
    const count = Math.floor(badge)
    if (!Number.isFinite(count) || count <= 0) return undefined
    return {
      kind: "count",
      text: count > MAX_COUNT ? `${MAX_COUNT}+` : String(count),
    }
  }
  if (typeof badge === "string" && badge !== "") {
    return { kind: "count", text: badge }
  }
  return undefined
}
