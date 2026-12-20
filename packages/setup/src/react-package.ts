import { hasWebApp, type AppChoices, type ProjectSetup } from "./setup"

export const REACT_PACKAGE = "@fabricator-ui/react"
export const REACT_PACKAGE_STYLES = `${REACT_PACKAGE}/styles.css`
export const REACT_NATIVE_PACKAGE = "@fabricator-ui/react-native"
export const REACT_NATIVE_PACKAGE_STYLES = `${REACT_NATIVE_PACKAGE}/styles.css`
/** Fabricator's theme and utilities for an app's own Tailwind CSS. */
export const REACT_PACKAGE_TAILWIND = `${REACT_PACKAGE}/tailwind.css`
/** The theme contract a package app's `fabricator.theme.ts` imports. */
export const THEME_PACKAGE = "@fabricator-ui/theme"

/**
 * The Fontsource stylesheet a package app imports for its typeface, by the
 * theme's `font`. The website's registry/fabricator/package-fonts.ts is the
 * source; a test there keeps this in step.
 */
export const PACKAGE_FONTS: Record<
  string,
  { package: string; version: string; stylesheet: string }
> = {
  inter: {
    package: "@fontsource-variable/inter",
    version: "5.3.2",
    stylesheet: "opsz.css",
  },
  geist: {
    package: "@fontsource-variable/geist",
    version: "5.3.1",
    stylesheet: "index.css",
  },
  "noto-sans": {
    package: "@fontsource-variable/noto-sans",
    version: "5.3.1",
    stylesheet: "index.css",
  },
  "sf-pro": {
    package: "@fontsource-variable/inter",
    version: "5.3.2",
    stylesheet: "opsz.css",
  },
}

/** The font for a look's `font`, Inter when it's unset or not a typeface. */
export function getPackageFont(font: string | undefined) {
  const entry = PACKAGE_FONTS[font ?? "inter"] ?? PACKAGE_FONTS.inter!
  return {
    ...entry,
    spec: `${entry.package}@${entry.version}`,
    import: `${entry.package}/${entry.stylesheet}`,
  }
}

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
