// Upstream's blocks and examples are built for Base UI only, so a UI SDK
// project can't install them. The registry has no file for them on UI SDK,
// and without this check the install would only say "not found".

/** The requested items that only the Base UI registry has. */
export function findBaseOnlyItems(
  names: readonly string[],
  uiSdkNames: ReadonlySet<string>,
  baseNames: ReadonlySet<string>
) {
  return names.filter((name) => !uiSdkNames.has(name) && baseNames.has(name))
}

export function getBaseOnlyMessage(names: readonly string[]) {
  const list =
    names.length === 1
      ? names[0]
      : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`
  const [verb, pronoun] = names.length === 1 ? ["is", "it"] : ["are", "they"]
  return `${list} ${verb} on Base UI only, so ${pronoun} can't install on UI SDK. Use a Fabricator block, or a project on Base UI.`
}
