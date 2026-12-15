// What an Avatar shows from its props, shared by React web and React Native:
// the initials its fallback derives from a name, and the tooltip it opens.

// Notes after a name ("(you)", "[admin]") aren't part of it.
const BRACKETED = /\([^)]*\)|\[[^\]]*\]/g
const WORD_CHARACTER = /[\p{L}\p{N}]/u

function getFirstCharacter(word: string) {
  return Array.from(word).find((character) => WORD_CHARACTER.test(character))
}

/**
 * Up to two initials for a name: the first letters of its first and last
 * words. A handle ("@ada") or an email address reads by its name, and a name
 * with no letter or number gives "".
 */
export function getInitials(name: string | undefined) {
  if (!name) return ""
  const local = name.includes("@") ? name.replace(/@[^\s@]*$/, "") : name
  const words = (local || name)
    .replace(BRACKETED, " ")
    .split(/\s+/)
    .map(getFirstCharacter)
    .filter((character) => character !== undefined)
  if (words.length === 0) return ""
  const initials = words.length === 1 ? [words[0]] : [words[0], words.at(-1)]
  return initials.join("").toLocaleUpperCase()
}

/**
 * The tooltip content an Avatar's `tooltip` asks for: a string or node is its
 * content, `true` shows the alt text, and an object of content props (told
 * apart by `isProps`) passes through, with the alt text as its content when it
 * has none. Nothing to show is `undefined`.
 */
export function getAvatarTooltipProps<
  Node,
  Props extends { children?: unknown },
>(
  tooltip: Node | Props,
  alt: string | undefined,
  isProps: (value: Node | Props) => value is Props
): Props | { children: Node | string } | undefined {
  if (tooltip === undefined || tooltip === null) return
  if (tooltip === false || tooltip === "") return
  if (tooltip === true) return alt ? { children: alt } : undefined
  if (!isProps(tooltip)) return { children: tooltip }
  if (tooltip.children !== undefined || !alt) return tooltip
  return { ...tooltip, children: alt }
}
