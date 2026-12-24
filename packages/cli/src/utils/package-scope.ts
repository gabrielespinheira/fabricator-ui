// Which npm scope an app installs the component packages from. New setups
// install `@fab-js`; an app on `@fabricator-ui` keeps it, so every command that
// writes an import or a dependency asks the app first.

import { getPackageNames, getPackageScope } from "@fabricator-ui/setup"

import { readPackageJson } from "./native"

/** The package names for the app in `directory`, by the scope it declares. */
export function getAppPackages(directory: string) {
  const manifest = readPackageJson(directory)
  return getPackageNames(
    getPackageScope({
      ...manifest?.devDependencies,
      ...manifest?.dependencies,
    })
  )
}
