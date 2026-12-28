// Tailwind compiles its child and descendant variants, `*:` and `**:`, to
// `:is(.x > *)` and `:is(.x *)`. The browser can't skip a rule wrapped like
// that by its ancestor filter, so it tests every one against every element
// on the page: on the docs page they were a third of all selector matching.
// Unwrapped, `.x > *` matches the same elements with the same specificity,
// and the rule keeps its place in the stylesheet, so the cascade can't
// change. The site (postcss.config.mjs), the perf fixtures and the package
// build run this after Tailwind; copy-in projects compile the classes with
// their own Tailwind and keep the wrapped form.

/**
 * Splits `text` on `separator` outside brackets, parentheses and strings.
 * @param {string} text
 * @param {string} separator
 */
export function splitTopLevel(text, separator) {
  const parts = []
  let depth = 0
  let quote = ""
  let start = 0
  for (let index = 0; index < text.length; index++) {
    const char = text[index]
    if (char === "\\") index++
    else if (quote) {
      if (char === quote) quote = ""
    } else if (char === '"' || char === "'") quote = char
    else if (char === "(" || char === "[") depth++
    else if (char === ")" || char === "]") depth--
    else if (char === separator && depth === 0) {
      parts.push(text.slice(start, index))
      start = index + 1
    }
  }
  parts.push(text.slice(start))
  return parts
}

/**
 * The index of the parenthesis that closes the one at `open`, or -1.
 * @param {string} text
 * @param {number} open
 */
function findClosing(text, open) {
  let depth = 0
  let quote = ""
  for (let index = open; index < text.length; index++) {
    const char = text[index]
    if (char === "\\") index++
    else if (quote) {
      if (char === quote) quote = ""
    } else if (char === '"' || char === "'") quote = char
    else if (char === "(" || char === "[") depth++
    else if (char === ")" || char === "]") {
      depth--
      if (depth === 0) return index
    }
  }
  return -1
}

// The argument ends on its subject, `*`, after a child or descendant
// combinator (not an escaped `\*` in a class name).
const ENDS_ON_ANY_CHILD = /(?:\s*>\s*|\s+)\*$/
// What may follow the `:is()`: more of the subject's compound, or the next
// combinator.
const CONTINUES = /[\s>+~[:.#]/

/**
 * One selector, with a leading `:is(<one complex selector ending in > * or
 * a descendant *>)` unwrapped. Anything else comes back as it was: only an
 * `:is()` that opens the selector can go, since one after a combinator
 * would bind differently.
 * @param {string} selector
 */
export function unwrapChildSelector(selector) {
  const leading = /^\s*/.exec(selector)?.[0] ?? ""
  const body = selector.slice(leading.length)
  if (!body.startsWith(":is(")) return selector
  const end = findClosing(body, ":is".length)
  if (end === -1) return selector
  const argument = body.slice(":is(".length, end)
  if (splitTopLevel(argument, ",").length !== 1) return selector
  if (!ENDS_ON_ANY_CHILD.test(argument) || /\\\*$/.test(argument))
    return selector
  const rest = body.slice(end + 1)
  if (rest && !CONTINUES.test(rest[0] ?? "")) return selector
  return `${leading}${argument}${rest}`
}

/**
 * A rule's selector list, each selector unwrapped where it can be.
 * @param {string} list
 */
export function unwrapChildSelectors(list) {
  const selectors = splitTopLevel(list, ",")
  const unwrapped = selectors.map(unwrapChildSelector)
  return unwrapped.some((selector, index) => selector !== selectors[index])
    ? unwrapped.join(",")
    : list
}

/**
 * The PostCSS plugin. Keyframe selectors (`from`, `50%`) never match.
 * @returns {import("postcss").Plugin}
 */
export function fastChildSelectors() {
  return {
    postcssPlugin: "fabricator-fast-child-selectors",
    Rule(rule) {
      const selector = unwrapChildSelectors(rule.selector)
      if (selector !== rule.selector) rule.selector = selector
    },
  }
}
fastChildSelectors.postcss = true
