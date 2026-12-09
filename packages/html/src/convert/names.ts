export const COMPONENT_PREFIX = "fab-"
export const KIT_PREFIX = "wf-"

/** `DialogTrigger` → `fab-dialog-trigger`, `InputOTPSlot` → `fab-input-otp-slot`. */
export function getTagName(exportName: string) {
  const kebab = exportName
    .replace(/([a-z0-9])([A-Z])/g, "$1-$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1-$2")
    .toLowerCase()
  return `${COMPONENT_PREFIX}${kebab}`
}

/** `default-value` → `defaultValue`. HTML lowercases attribute names, so props are written in kebab case. */
export function getPropName(attribute: string) {
  if (attribute === "class") return "className"
  if (attribute === "for") return "htmlFor"
  if (attribute === "tabindex") return "tabIndex"
  if (isPassThroughAttribute(attribute)) return attribute
  return attribute.replace(/-([a-z0-9])/g, (_, letter: string) =>
    letter.toUpperCase()
  )
}

/** `defaultValue` → `default-value`, the inverse of `getPropName` for the converter and the reference. */
export function getAttributeName(prop: string) {
  if (prop === "className") return "class"
  if (prop === "htmlFor") return "for"
  if (prop === "tabIndex") return "tabindex"
  if (isPassThroughAttribute(prop)) return prop
  return prop.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)
}

function isPassThroughAttribute(name: string) {
  return (
    name.startsWith("aria-") ||
    name.startsWith("data-") ||
    name === "id" ||
    name === "role" ||
    name === "style"
  )
}

export function isComponentTag(tag: string) {
  return tag.startsWith(COMPONENT_PREFIX)
}

/** The closest known name within an edit distance of 3, for "Did you mean" hints. */
export function findClosestName(name: string, candidates: Iterable<string>) {
  let best: string | undefined
  let bestDistance = 4
  for (const candidate of candidates) {
    const distance = getEditDistance(name, candidate)
    if (distance < bestDistance) {
      best = candidate
      bestDistance = distance
    }
  }
  return best
}

function getEditDistance(left: string, right: string) {
  const previous = Array.from({ length: right.length + 1 }, (_, index) => index)
  for (let row = 1; row <= left.length; row++) {
    let diagonal = previous[0] ?? 0
    previous[0] = row
    for (let column = 1; column <= right.length; column++) {
      const above = previous[column] ?? 0
      const cost = left[row - 1] === right[column - 1] ? 0 : 1
      previous[column] = Math.min(
        above + 1,
        (previous[column - 1] ?? 0) + 1,
        diagonal + cost
      )
      diagonal = above
    }
  }
  return previous[right.length] ?? 0
}
