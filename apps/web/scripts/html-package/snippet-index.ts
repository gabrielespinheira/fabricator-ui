/** Docs examples are named `<item>-<variant>`; an item's snippets are those named after it. */
export function groupSnippetsByItem(
  snippetNames: readonly string[],
  items: readonly string[]
) {
  const longestFirst = [...items].sort(
    (left, right) => right.length - left.length
  )
  const groups: Record<string, string[]> = {}
  for (const name of [...snippetNames].sort()) {
    const item = longestFirst.find(
      (candidate) => name === candidate || name.startsWith(`${candidate}-`)
    )
    if (item === undefined) continue
    ;(groups[item] ??= []).push(name)
  }
  return Object.fromEntries(
    Object.entries(groups).sort(([left], [right]) => left.localeCompare(right))
  )
}
