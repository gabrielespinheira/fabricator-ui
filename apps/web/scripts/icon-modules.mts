import { getExportNames, loadOutlineIcons } from "@fabricator-ui/icons-core"

/** Each icon's export names (`HouseIcon`, `HomeIcon`) → its module (`house`). */
export function readIconModules() {
  return new Map(
    loadOutlineIcons().flatMap(({ name, aliases }) =>
      [name, ...aliases.map((alias) => alias.name)]
        .flatMap(getExportNames)
        .map((exportName): [string, string] => [exportName, name])
    )
  )
}
