import { hasWebApp, type AppChoices, type ProjectSetup } from "./setup"

export const DISTRIBUTIONS = ["source", "package"] as const
export const REACT_PACKAGE = "@fabricator-ui/react"
export const REACT_PACKAGE_STYLES = `${REACT_PACKAGE}/styles.css`
export const REACT_NATIVE_PACKAGE = "@fabricator-ui/react-native"
export const REACT_NATIVE_PACKAGE_STYLES = `${REACT_NATIVE_PACKAGE}/styles.css`
/** Fabricator's theme and utilities for an app's own Tailwind CSS. */
export const REACT_PACKAGE_TAILWIND = `${REACT_PACKAGE}/tailwind.css`

export function getPackageSetupError(
  setup: AppChoices & Pick<ProjectSetup, "name">
) {
  if (setup.project === "existing") return null
  if (setup.project !== "monorepo") {
    return "Create a monorepo to set up packages in a new project."
  }
  if (
    hasWebApp(setup) &&
    setup.framework !== "next" &&
    setup.framework !== "vite"
  ) {
    return "Package setup supports Next.js and Vite React apps."
  }
  const name = setup.name.trim()
  if (name && !/^[a-z0-9][a-z0-9._-]{0,213}$/.test(name)) {
    return "Choose a project name using lowercase letters, numbers, dots, underscores or hyphens."
  }
  return null
}
